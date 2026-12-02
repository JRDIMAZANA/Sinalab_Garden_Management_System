import "../queueStyle.css"; // Make sure this matches your CSS file name
import QueuingContainer from '../components/QueuingContainer';
import { useState, useEffect } from 'react';

const QueuingPage = () => {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    
    // Modal State
    const [modalOpen, setModalOpen] = useState(false);
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [nextStatusText, setNextStatusText] = useState("");

    // 1. Standalone fetch function
    const fetchOrders = async () => {
        try {
            const response = await fetch('http://localhost:3000/orderqueue/all');
            if (!response.ok) throw new Error(response.status);
            const result = await response.json(); 
            
            // Smart update: Only change state if the data is actually different
            setData(prevData => {
                if (JSON.stringify(prevData) === JSON.stringify(result)) {
                    return prevData; 
                }
                return result; 
            });
        } catch (e) {
            console.log("Error fetching data:", e.message);
        } finally {
            setLoading(false);
        }
    };

    // 2. Set up the live polling interval
    useEffect(() => {
        fetchOrders(); // Fetch immediately on load

        const intervalId = setInterval(() => {
            fetchOrders(); // Fetch every 3 seconds
        }, 3000); 

        // Cleanup function: stop fetching if user leaves the page
        return () => clearInterval(intervalId);
    }, []);

    // 3. Handle Update click (Open Modal)
    const handleUpdateClick = (order) => {
        // Force string, lowercase, and trim to prevent matching errors
        const currentStatus = String(order.status || "").toLowerCase().trim();
        
        const statusMap = {
            "pending": "preparing",
            "preparing": "to serve",
            "to serve": "completed",
            "completed": "completed"
        };

        // Determine next status, fallback to 'preparing' if status is missing
        const nextStatus = statusMap[currentStatus] || "preparing";

        setSelectedOrder(order);
        setNextStatusText(nextStatus);
        setModalOpen(true);
    };

    // 4. Confirm Update (Send to Backend)
    const confirmUpdate = async () => {
        if (!selectedOrder) return;

        try {
            const response = await fetch(`http://localhost:3000/orderqueue/${selectedOrder.orderId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: nextStatusText }),
            });

            if (!response.ok) throw new Error("Failed to update");

            // Re-fetch data immediately to sync the UI
            await fetchOrders();
            
        } catch (e) {
            console.error("Error updating order:", e.message);
            alert("Failed to update the order status.");
        } finally {
            setModalOpen(false);
            setSelectedOrder(null);
        }
    };

    if (loading) return <h1 style={{ padding: '20px' }}>Loading orders...</h1>;

    return (
        <>
            <QueuingContainer data={data} onUpdateClick={handleUpdateClick} />

            {/* Custom Confirmation Modal */}
            {modalOpen && selectedOrder && (
                <div className="modal-overlay">
                    <div className="modal-content">
                        <h2>Confirm Status Update</h2>
                        <p>
                            Are you sure you want to change the status of <strong>Order #{selectedOrder.orderNum || selectedOrder.orderId}</strong> from 
                            <span className="status-badge"> {selectedOrder.status || "Unknown"} </span> to 
                            <span className="status-badge status-badge--next"> {nextStatusText} </span>?
                        </p>
                        <div className="modal-actions">
                            <button className="btn-cancel" onClick={() => setModalOpen(false)}>
                                Cancel
                            </button>
                            <button className="btn-confirm" onClick={confirmUpdate}>
                                Yes, Update
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default QueuingPage;