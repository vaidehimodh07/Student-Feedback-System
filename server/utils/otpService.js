import supabase from '../config/supabase.js';
import { sendViaGmail } from './mailService.js';

const useLocalDb = process.env.USE_LOCAL_DB === 'true';
const localDevOtp = process.env.LOCAL_DEV_OTP || '123456';

export const generateOtp = async (contact) => {
  const otp = useLocalDb
    ? localDevOtp
    : Math.floor(100000 + Math.random() * 900000).toString();

  const { error } = await supabase.from('otps').insert([{ contact, otp }]);
  if (error) console.error('Error saving OTP:', error);

  console.log(`=========================================`);
  console.log(`📧 EMAIL OTP for ${contact}: ${otp}`);
  console.log(`=========================================`);

  if (useLocalDb) {
    console.log(`Using local dev OTP for ${contact}: ${otp}`);
  } else {
    await sendViaGmail({
      to: contact,
      subject: 'Your OTP Code',
      text: `Your OTP code is ${otp}. It is valid for 5 minutes.`,
    });
  }

  return otp;
};

export const verifyOtp = async (contact, otp) => {
  const { data: record, error } = await supabase
    .from('otps')
    .select('*')
    .eq('contact', contact)
    .eq('otp', otp)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !record) return false;

  const now = new Date();
  const created = new Date(record.created_at);
  if (now - created > 300000) {
    console.log('OTP expired');
    return false;
  }

  await supabase.from('otps').delete().eq('id', record.id);
  return true;
};
