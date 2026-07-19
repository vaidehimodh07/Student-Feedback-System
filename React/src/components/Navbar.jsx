import { Link } from "react-router-dom";

const Navbar = ({ role }) => {
  return (
    <nav style={styles.nav}>
      <h3>{role} Dashboard</h3>
      <div>
        <Link to={`/${role.toLowerCase()}/home`}>Home</Link>{" "}
        <Link to={`/${role.toLowerCase()}/profile`}>Profile</Link>
      </div>
    </nav>
  );
};

const styles = {
  nav: {
    display: "flex",
    justifyContent: "space-between",
    padding: "10px 20px",
    background: "#4f46e5",
    color: "white",
  },
};

export default Navbar;
