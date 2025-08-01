require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

// It's best practice to store these in your .env file
const supabaseUrl = 'https://juhnxvzkaudywaqhzbxv.supabase.co'; 
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp1aG54dnprYXVkeXdhcWh6Ynh2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQwMzQyMjAsImV4cCI6MjA2OTYxMDIyMH0.ZhD0EZsx6zv5NiJJuT2Ztt2DvpPjSWCQCiyqgrBBcqg';

if (!supabaseUrl || !supabaseKey) {
    throw new Error('Supabase URL or Key is missing. Please check your configuration.');
}

const supabase = createClient(supabaseUrl, supabaseKey);

module.exports = supabase;