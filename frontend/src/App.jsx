import { useState } from "react";
import OrderForm from "./OrderForm.jsx";
import OrderStatus from "./OrderStatus.jsx";
import OrdersList from "./OrdersList.jsx";

export default function App() {
  const [orderId, setOrderId] = useState(null); // the order being tracked
  const [refreshKey, setRefreshKey] = useState(0); // tells the list to reload

  function handleCreated(newOrderId) {
    setOrderId(newOrderId);
    setRefreshKey((k) => k + 1);
  }

  return (
    <div>
      <h1>Order Tracker</h1>
      <OrderForm onCreated={handleCreated} />
      {orderId && <OrderStatus orderId={orderId} />}
      <OrdersList refreshKey={refreshKey} />
    </div>
  );
}