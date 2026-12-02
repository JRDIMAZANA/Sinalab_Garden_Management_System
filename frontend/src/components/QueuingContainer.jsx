const QueuingContainer = ({ data, onUpdateClick }) => {
    return (
        <>
        <section>
            <h1 id="Header">Orders</h1>
        </section>

        <section id="Container">
            <section id="OrderContainer">
                <article className="title">
                    <h1>Active Orders</h1>
                </article>
                
                <article id="ActiveOrders">
                    {data.map((orderqueue) => {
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
                                    <strong style={{ textTransform: 'capitalize' }}>
                                        {orderqueue.status}
                                    </strong>
                                </p>
                                <p style={{ fontSize: '0.85rem', color: '#666', marginTop: '10px' }}>
                                    Placed at: {timePlaced}
                                </p>
                                
                                {}
                                <button 
                                    onClick={() => onUpdateClick(orderqueue)}
                                    disabled={isCompleted}
                                >
                                    {isCompleted ? "Completed" : "Update"}
                                </button>
                            </div>
                        );
                    })}
                </article>
            </section>
        </section>
        </>
    );
};

export default QueuingContainer;