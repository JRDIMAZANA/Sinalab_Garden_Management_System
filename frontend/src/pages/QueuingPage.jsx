import "../queueStyle.css"; 
import { useState, useEffect } from 'react';
import { apiFetch } from "../auth/api.js";

const QueuingPage = () => {
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    
    const [modalOpen, setModalOpen] = useState(false);
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [nextStatusText, setNextStatusText] = useState("");

    const fetchOrders = async () => {
        try {
            const response = await apiFetch('/orderqueue/all');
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
                if (weightA === weightB) return a.orderId - b.orderId; 
                return weightA - weightB;
            });

            setOrders(prevData => {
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
        const timeoutId = setTimeout(() => {
            fetchOrders();
        }, 0);

        const intervalId = setInterval(fetchOrders, 3000); 
        
        return () => {
            clearTimeout(timeoutId);
            clearInterval(intervalId);
        };
    }, []);

    // Staff Update Logic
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
            const response = await apiFetch(`/orderqueue/${selectedOrder.orderId}`, {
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

    const preparingOrders = orders.filter(order => order.status === 'preparing');
    const readyOrders = orders.filter(order => order.status === 'to serve');

    return (
        <div className="master-page">
            
            {}
            <header className="Header">
                <h1>Orders</h1>
            </header>

            {}
            <section className="staff-section">
                <div id="OrderContainer">
                    <article className="title">
                        <h1>Active Orders</h1>
                    </article>
                    
                    <article id="ActiveOrders">
                        {orders.map((orderqueue) => {
                            const statusClass = `card-${String(orderqueue.status || 'pending').toLowerCase().replace(/\s+/g, '-')}`;
                            const timePlaced = orderqueue.placedAt 
                                ? new Date(orderqueue.placedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                                : "Unknown";
                            const isCompleted = String(orderqueue.status).toLowerCase().trim() === 'completed';

                            return (
                                <div className={`ready-list ${statusClass}`} key={orderqueue.orderId}>
                                    <h1>Order No: {orderqueue.orderNum}</h1>
                                    <p>Table No: {orderqueue.tableNum}</p>
                                    <p>{orderqueue.orderList}</p>
                                    <p style={{ marginTop: '10px', fontSize: '1.1rem' }}>
                                        <strong>Status: </strong>
                                        <strong style={{ textTransform: 'capitalize' }}>{orderqueue.status}</strong>
                                    </p>
                                    <p style={{ fontSize: '0.85rem', color: '#666', marginTop: '10px' }}>
                                        Placed at: {timePlaced}
                                    </p>
                                    
                                    <button onClick={() => handleUpdateClick(orderqueue)} disabled={isCompleted}>
                                        {isCompleted ? "Completed" : "Update"}
                                    </button>
                                </div>
                            );
                        })}
                    </article>
                </div>
            </section>

            {}
            <section className="customer-section">
                <div className="customer-header">
                    <h1>Customer Order Status</h1>
                </div>

                <div className="display-split">
                    {}
                    <div className="display-half">
                        <div className="display-column-header preparing-header">
                            <h2>Preparing</h2>
                        </div>
                        <div className="display-grid">
                            {preparingOrders.length === 0 ? (
                                <p className="empty-message">No orders currently preparing</p>
                            ) : (
                                preparingOrders.map(order => (
                                    <div key={order.orderId} className="customer-card card-preparing">
                                        <h1>#{order.orderNum}</h1>
                                        <p>Table: {order.tableNum}</p>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                    {}
                    <div className="display-half">
                        <div className="display-column-header ready-header">
                            <h2>To Serve</h2>
                        </div>
                        <div className="display-grid">
                            {readyOrders.length === 0 ? (
                                <p className="empty-message">No orders ready yet</p>
                            ) : (
                                readyOrders.map(order => (
                                    <div key={order.orderId} className="customer-card card-to-serve ready-glow">
                                        <h1>#{order.orderNum}</h1>
                                        <p>Table: {order.tableNum}</p>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            </section>

            {}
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
        </div>
    );
};

export default QueuingPage;