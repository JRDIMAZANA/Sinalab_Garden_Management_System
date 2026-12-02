import "../queueStyle.css"; 
import QueuingContainer from '../components/QueuingContainer';
import { useState, useEffect } from 'react';

const QueuingPage = () => {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    
    const [modalOpen, setModalOpen] = useState(false);
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [nextStatusText, setNextStatusText] = useState("");

    const fetchOrders = async () => {
        try {
            const response = await fetch('http://localhost:3000/orderqueue/all');
            if (!response.ok) throw new Error(response.status);
            let result = await response.json(); 
            
            const statusWeight = {
                "pending": 1,
                "preparing": 2,
                "to serve": 3,
                "completed": 4
            };

            result.sort((a, b) => {
                const weightA = statusWeight[String(a.status).toLowerCase()] || 5;
                const weightB = statusWeight[String(b.status).toLowerCase()] || 5;
                
                if (weightA === weightB) {
                    return a.orderId - b.orderId; 
                }
                return weightA - weightB;
            });

            setData(prevData => {
                if (JSON.stringify(prevData) === JSON.stringify(result)) return prevData;
                return result; 
            });
        } catch (e) {
            console.log("Error fetching data:", e.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchOrders(); 
        const intervalId = setInterval(fetchOrders, 3000); 
        return () => clearInterval(intervalId);
    }, []);

    const handleUpdateClick = (order) => {
        const currentStatus = String(order.status || "").toLowerCase().trim();
        const statusMap = {
            "pending": "preparing",
            "preparing": "to serve",
            "to serve": "completed",
            "completed": "completed"
        };
        const nextStatus = statusMap[currentStatus] || "preparing";

        setSelectedOrder(order);
        setNextStatusText(nextStatus);
        setModalOpen(true);
    };

    const confirmUpdate = async () => {
        if (!selectedOrder) return;

        try {
            const response = await fetch(`http://localhost:3000/orderqueue/${selectedOrder.orderId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: nextStatusText }),
            });

            if (!response.ok) throw new Error("Failed to update");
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

            {modalOpen && selectedOrder && (
                <div className="modal-overlay">
                    <div className="modal-content">
                        <h2>Confirm Status Update</h2>
                        <p>
                            Are you sure you want to change the status of <strong>Order #{selectedOrder.orderNum || selectedOrder.orderId}</strong> from 
                            <span className="status-badge"> {selectedOrder.status || "Unknown"} </span> to 
                            <span className="status-badge status-badge--next"> {nextStatusText} </span>?
                            <br /><br />
                            <span style={{ fontSize: '0.85rem', color: '#666' }}>
                                Order was placed at: {selectedOrder.placedAt ? new Date(selectedOrder.placedAt).toLocaleTimeString() : "Unknown"}
                            </span>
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