async function test() {
  try {
    const res = await fetch('https://ljawwvctsvwqiyxowxgs.supabase.co/rest/v1/', {
      headers: {
        'apikey': process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      }
    });
    console.log("Status:", res.status);
    console.log("Data:", await res.text());
  } catch(e) {
    console.error("Error:", e);
  }
}
test();
