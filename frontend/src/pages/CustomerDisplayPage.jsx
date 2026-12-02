import { useState, useEffect } from 'react';
import '../queueStyle.css'; 

const CustomerDisplayPage = () => {
    const [preparingOrders, setPreparingOrders] = useState([]);
    const [readyOrders, setReadyOrders] = useState([]);

    const fetchLiveOrders = async () => {
        try {
            const response = await fetch('http://localhost:3000/orderqueue/all');
            const data = await response.json();
            
            const preparing = data.filter(order => order.status === 'preparing');
            const ready = data.filter(order => order.status === 'to serve');

            preparing.sort((a, b) => new Date(b.preparedAt) - new Date(a.preparedAt));
            ready.sort((a, b) => new Date(b.readyAt) - new Date(a.readyAt));

            setPreparingOrders(preparing);
            setReadyOrders(ready);
        } catch (error) {
            console.error("Failed to fetch live orders", error);
        }
    };

    useEffect(() => {
        fetchLiveOrders();
        const interval = setInterval(fetchLiveOrders, 3000); 
        return () => clearInterval(interval);
    }, []);

    return (
        <>
        <section class="display-wrapper">
            <section id="Header">
                <h1>Order Status</h1>
            </section>

            <section class="display-split">
                
                {}
                <article class="display-half">
                    <div class="display-column-header preparing-header">
                        <h2>Preparing</h2>
                    </div>
                    <div class="display-grid">
                        {preparingOrders.length === 0 ? (
                            <p class="empty-message">No orders currently preparing</p>
                        ) : (
                            preparingOrders.map(order => (
                                <div key={order.orderId} class="customer-card card-preparing">
                                    <h1>#{order.orderNum}</h1>
                                    <p>Table: {order.tableNum}</p>
                                </div>
                            ))
                        )}
                    </div>
                </article>

                {}
                <article class="display-half">
                    <div class="display-column-header ready-header">
                        <h2>To Serve</h2>
                    </div>
                    <div class="display-grid">
                        {readyOrders.length === 0 ? (
                            <p class="empty-message">No orders ready yet</p>
                        ) : (
                            readyOrders.map(order => (
                                <div key={order.orderId} class="customer-card card-to-serve ready-glow">
                                    <h1>#{order.orderNum}</h1>
                                    <p>Table: {order.tableNum}</p>
                                </div>
                            ))
                        )}
                    </div>
                </article>

            </section>
        </section>
        </>
    );
};

export default CustomerDisplayPage;