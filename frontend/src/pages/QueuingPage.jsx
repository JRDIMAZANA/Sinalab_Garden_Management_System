import "../queueStyle.css";
import QueuingContainer from '../components/QueuingContainer';
import { useState, useEffect } from 'react';

const QueuingPage = () => {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    
    // Modal State
    const [modalOpen, setModalOpen] = useState(false);
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [nextStatusText, setNextStatusText] = useState("");

    useEffect(() => {
        const getData = async () => {
            try {
                const response = await fetch('http://localhost:3000/orderqueue/all');
                if (!response.ok) throw new Error(response.status);
                const result = await response.json(); 
                setData(result);
            } catch (e) {
                console.log("Error fetching data:", e.message);
            } finally {
                setLoading(false);
            }
        };
        getData();
    }, []);

    const handleUpdateClick = (order) => {
        const currentStatus = String(order.status || "").toLowerCase().trim();
        
        const statusMap = {
            "pending": "preparing",
            "preparing": "to serve",
            "to serve": "completed",
            "completed": "completed"
        };

        let nextStatus = statusMap[currentStatus];

        if (!nextStatus) {
            console.warn("Could not find status:", currentStatus, "Defaulting to preparing.");
            nextStatus = "preparing";
        }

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

            setData(prevData => 
                prevData.map(order => 
                    order.orderId === selectedOrder.orderId 
                        ? { ...order, status: nextStatusText } 
                        : order
                )
            );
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
            <KitchenQueueContainer data={data} onUpdateClick={handleUpdateClick} />

            {}
            {modalOpen && selectedOrder && (
                <div className="modal-overlay">
                    <div className="modal-content">
                        <h2>Confirm Status Update</h2>
                        <p>
                            Are you sure you want to change the status of <strong>Order #{selectedOrder.orderNum || selectedOrder.orderId || "Unknown"}</strong> from 
                            {}
                            <span className="status-badge"> {selectedOrder.status || "No Status"} </span> to 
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