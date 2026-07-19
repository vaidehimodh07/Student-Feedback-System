/**
 * Neon Serverless HTTP API - Cloudflare Workers compatible
 * 
 * Cloudflare Workers cannot use persistent TCP connections (like pg client).
 * This module uses Neon's HTTP API instead of TCP for true serverless compatibility.
 * 
 * API Docs: https://neon.tech/docs/reference/http-api
 */

import { neon } from '@neondatabase/serverless';

const quoteIdent = (name) => `"${name.replace(/\"/g, '""')}"`;

// JSONB (and any object/array) columns need to be JSON-stringified before
// being sent as a query parameter — passing a raw JS array/object leaves
// Postgres unable to resolve it against a jsonb column (it tries to treat
// it as a Postgres array type instead), which fails with something like
// "column is of type jsonb but expression is of type text[]".
// null/undefined and primitives (string/number/boolean) pass through
// unchanged; Date objects are also left alone since some columns expect a
// native timestamp, not a JSON string.
const serializeValue = (value) => {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value;
  if (typeof value === 'object') return JSON.stringify(value);
  return value;
};

class NeonHttpQueryBuilder {
  constructor(table, connectionString) {
    this.table = table;
    this.connectionString = connectionString;
    this.filters = [];
    this.sort = null;
    this.limitCount = null;
    this.singleMode = null;
    this.selectColumns = '*';
    this.selectOptions = {};
    this.writeOperation = null;
    this.writePayload = null;
    this.returnData = false;
  }

  select(columns = '*', options = {}) {
    this.selectColumns = columns;
    this.selectOptions = options;
    if (this.writeOperation) this.returnData = true;
    return this;
  }

  insert(rows) {
    this.writeOperation = 'insert';
    this.writePayload = Array.isArray(rows) ? rows : [rows];
    return this;
  }

  update(data) {
    this.writeOperation = 'update';
    this.writePayload = data;
    return this;
  }

  delete() {
    this.writeOperation = 'delete';
    return this;
  }

  eq(field, value) {
    this.filters.push({ type: 'eq', field: field.replace(/"/g, ''), value });
    return this;
  }

  in(field, values) {
    this.filters.push({ type: 'in', field: field.replace(/"/g, ''), values });
    return this;
  }

  or(expression) {
    this.filters.push({ type: 'or', expression });
    return this;
  }

  order(field, options = {}) {
    this.sort = {
      field: field.replace(/"/g, ''),
      ascending: options.ascending !== false
    };
    return this;
  }

  limit(count) {
    this.limitCount = count;
    return this;
  }

  single() {
    this.singleMode = 'single';
    return this;
  }

  maybeSingle() {
    this.singleMode = 'maybe';
    return this;
  }

  // Makes `await builder` actually run the query. Without this, awaiting
  // the builder just resolves to the builder object itself (since it has
  // no .then), so destructuring { data, error } silently gave you
  // { data: undefined, error: undefined } on every call.
  then(onFulfilled, onRejected) {
    return this.buildAndExecute().then(onFulfilled, onRejected);
  }

  catch(onRejected) {
    return this.buildAndExecute().catch(onRejected);
  }

  async buildAndExecute() {
    let sql = '';
    let params = [];

    // SELECT
    if (!this.writeOperation) {
      // Column lists must be quoted per-identifier, or Postgres folds
      // unquoted mixed-case names (e.g. className) to lowercase (classname),
      // which then fails to match the actual quoted column in the schema.
      const isPlainIdent = (c) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(c);
      const wantsCount = this.selectOptions && this.selectOptions.count === 'exact';
      const cols = wantsCount
        ? 'COUNT(*) AS count'
        : (this.selectColumns === '*'
            ? '*'
            : this.selectColumns
                .split(',')
                .map(c => c.trim())
                .map(c => (c === '*' || !isPlainIdent(c) ? c : quoteIdent(c)))
                .join(','));
      sql = `SELECT ${cols} FROM ${quoteIdent(this.table)}`;

      // WHERE clause
      if (this.filters.length > 0) {
        const whereParts = this.filters.map((f) => {
          if (f.type === 'eq') {
            params.push(f.value);
            // Cast to text: params are sent as text regardless of the
            // column's real type, so comparing a UUID column against a
            // text param throws "operator does not exist: uuid = text".
            // Casting the column side to text keeps this working for
            // both text and uuid columns.
            return `${quoteIdent(f.field)}::text = $${params.length}`;
          } else if (f.type === 'in') {
            f.values.forEach(v => params.push(v));
            const placeholders = f.values.map((_, j) => `$${params.length - f.values.length + j + 1}`).join(',');
            return `${quoteIdent(f.field)}::text = ANY(ARRAY[${placeholders}])`;
          } else if (f.type === 'or') {
            // Postgrest-style OR expression, e.g.
            // "division.eq.61,division.is.null,division.eq.,division.eq.All"
            const orClauses = f.expression.split(',').map(c => c.trim());
            const rendered = orClauses.map(clause => {
              if (clause.includes('.eq.')) {
                const [field, value] = clause.split('.eq.');
                params.push(value);
                return `${quoteIdent(field)}::text = $${params.length}`;
              } else if (clause.includes('.is.')) {
                const [field, value] = clause.split('.is.');
                if (value === 'null') return `${quoteIdent(field)} IS NULL`;
                if (value === 'true') return `${quoteIdent(field)} IS TRUE`;
                if (value === 'false') return `${quoteIdent(field)} IS FALSE`;
                return `${quoteIdent(field)} IS NULL`;
              }
              // Unknown filter shape — never emit raw, unvalidated text into
              // the query; skip it rather than risk a SQL syntax error or
              // an injection vector.
              console.warn('Unsupported or() clause, skipping:', clause);
              return null;
            }).filter(Boolean);
            // Wrap in parentheses — without this, SQL's AND-before-OR
            // precedence means the surrounding eq()/in() filters (joined
            // with AND below) would only apply to the FIRST branch of this
            // OR, silently ignoring semester/status/etc. for every other
            // branch (e.g. any row with division IS NULL would match
            // regardless of semester).
            return `(${rendered.join(' OR ')})`;
          }
        });
        sql += ` WHERE ${whereParts.join(' AND ')}`;
      }

      // ORDER BY
      if (this.sort) {
        const dir = this.sort.ascending ? 'ASC' : 'DESC';
        sql += ` ORDER BY ${quoteIdent(this.sort.field)} ${dir}`;
      }

      // LIMIT
      if (this.limitCount) {
        sql += ` LIMIT ${this.limitCount}`;
      }
    }

    // INSERT
    if (this.writeOperation === 'insert') {
      const rows = this.writePayload;
      if (rows.length === 0) return { data: [], error: null };

      const cols = Object.keys(rows[0]);
      const colList = cols.map(quoteIdent).join(',');
      const valuePlaceholders = rows.map((row, rowIdx) => {
        return '(' + cols.map((col, colIdx) => {
          params.push(serializeValue(row[col]));
          return `$${params.length}`;
        }).join(',') + ')';
      }).join(',');

      sql = `INSERT INTO ${quoteIdent(this.table)} (${colList}) VALUES ${valuePlaceholders}`;
      if (this.returnData) {
        sql += ` RETURNING *`;
      }
    }

    // UPDATE
    if (this.writeOperation === 'update') {
      const data = this.writePayload;
      const setClauses = Object.entries(data).map(([key, val]) => {
        params.push(serializeValue(val));
        return `${quoteIdent(key)} = $${params.length}`;
      });
      sql = `UPDATE ${quoteIdent(this.table)} SET ${setClauses.join(',')}`;

      if (this.filters.length > 0) {
        const whereParts = this.filters.map((f, i) => {
          if (f.type === 'eq') {
            params.push(f.value);
            return `${quoteIdent(f.field)}::text = $${params.length}`;
          }
        });
        sql += ` WHERE ${whereParts.join(' AND ')}`;
      }

      if (this.returnData) {
        sql += ` RETURNING *`;
      }
    }

    // DELETE
    if (this.writeOperation === 'delete') {
      sql = `DELETE FROM ${quoteIdent(this.table)}`;
      if (this.filters.length > 0) {
        const whereParts = this.filters.map((f) => {
          if (f.type === 'eq') {
            params.push(f.value);
            return `${quoteIdent(f.field)}::text = $${params.length}`;
          }
        });
        sql += ` WHERE ${whereParts.join(' AND ')}`;
      }
    }

    // Execute via Neon's official serverless HTTP driver
    try {
      const sqlFn = neon(this.connectionString);
      const rows = await sqlFn(sql, params);

      const wantsCount = !this.writeOperation && this.selectOptions && this.selectOptions.count === 'exact';
      if (wantsCount) {
        // COUNT(*) always comes back as a single row; Postgres returns it as
        // a bigint (string, to avoid precision loss), so coerce to Number.
        const count = Number(rows[0]?.count ?? 0);
        // head:true means "count only, no rows" — matches Supabase's
        // behavior of returning data:null in that case.
        const data = this.selectOptions.head ? null : rows;
        return { data, count, error: null };
      }

      if (this.singleMode === 'single') {
        return { data: rows[0] || null, error: null };
      } else if (this.singleMode === 'maybe') {
        return { data: rows[0] || null, error: null };
      }

      return { data: rows, error: null };
    } catch (error) {
      console.error('Neon HTTP error:', error);
      return { data: null, error: error.message };
    }
  }
}

class NeonHttpClient {
  constructor(connectionString) {
    if (!connectionString || !connectionString.startsWith('postgresql://')) {
      throw new Error('Invalid Neon connection string');
    }
    this.connectionString = connectionString;
  }

  from(table) {
    return new NeonHttpQueryBuilder(table, this.connectionString);
  }
}

export default NeonHttpClient;
