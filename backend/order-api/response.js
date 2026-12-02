// makeResponse builds the object that API Gateway expects back from a Lambda.
//
// statusCode -> HTTP status, e.g. 202, 400, 404
// bodyObject -> any JS object to send back, e.g. { orderId: "abc" }
export function makeResponse(statusCode, bodyObject) {
  return {
    statusCode,

    headers: {
      // Tells the browser the body is JSON
      "content-type": "application/json",

      // CORS: lets your React app (a different origin) read the response.
      // "*" is fine while learning; restrict it to your site later.
      "access-control-allow-origin": "*",
    },

    // API Gateway needs the body as a STRING, not an object
    body: JSON.stringify(bodyObject),
  };
}