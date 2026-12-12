const https = require('https');

const keyId = "rzp_test_T3562iaVu0HqiR";
const keySecret = "2ufDYrvD4l4hgG70JIv59JJW";
const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

const makeRazorpayRequest = (path, method, body) => {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: "api.razorpay.com",
      port: 443,
      path,
      method,
      headers: {
        "Authorization": `Basic ${auth}`,
        "Content-Type": "application/json",
      },
    };

    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => { data += chunk; });
      res.on("end", () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(e);
        }
      });
    });

    req.on("error", (err) => reject(err));
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
};

async function main() {
  const body = {
    amount: 1000,
    currency: "INR",
    receipt: "test_receipt_123"
  };
  const res = await makeRazorpayRequest('/v1/orders', 'POST', body);
  console.log("RAZORPAY RESPONSE:", JSON.stringify(res, null, 2));
}

main().catch(err => console.error("Error:", err));
