import { validateOrder } from "./validate.js";
console.log(validateOrder({ customerName: "Sam", items: [{ productId: "P100", quantity: 9 }] }));
console.log(validateOrder({ customerName: "", items: [] }));