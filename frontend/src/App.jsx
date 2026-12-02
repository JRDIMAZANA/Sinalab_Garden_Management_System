import OrderingSystem from "./pages/orderingSystem.jsx";
import QueuingPage from "./pages/QueuingPage.jsx";
import CustomerDisplayPage from "./pages/CustomerDisplayPage.jsx";
import Attendance from "./pages/Attendance.jsx";
import { BrowserRouter, Route, Routes } from "react-router-dom";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/cashier" element={<OrderingSystem />} />
        <Route path="/queue" element={<QueuingPage />} />
        <Route path="/display" element={<CustomerDisplayPage />} />
        <Route path="/attendance" element={<Attendance />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
