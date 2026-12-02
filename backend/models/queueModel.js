import pool from '../config/db.js';


export const fetchAllOrder = async () => {
    const [rows] = await pool.query("SELECT * FROM orderqueue ORDER BY orderId ASC");
    return rows;
};

export const findOrderByOrderNumber = async(orderqueue) =>{
    const [rows] = await pool.query("SELECT * FROM orderqueue WHERE orderNum=?",
        [orderqueue.orderNum]
    );
    return rows;
};

export const findOrderById = async(orderId) =>{
    const [rows] = await pool.query("SELECT * FROM orderqueue WHERE orderId=?",
        [orderId]
    );
    return rows;
}

//update
export const update = async (orderqueue) => {
    let query = "";
    let params = [];

    if (orderqueue.status === 'preparing') {
        query = "UPDATE orderqueue SET status = ?, preparedAt = NOW() WHERE orderId = ?";
        params = [orderqueue.status, orderqueue.orderId];
    } else if (orderqueue.status === 'to serve') {
        query = "UPDATE orderqueue SET status = ?, readyAt = NOW() WHERE orderId = ?";
        params = [orderqueue.status, orderqueue.orderId];
    } else if (orderqueue.status === 'completed') {
        query = "UPDATE orderqueue SET status = ?, completedAt = NOW() WHERE orderId = ?";
        params = [orderqueue.status, orderqueue.orderId];
    } else {
        query = "UPDATE orderqueue SET status = ? WHERE orderId = ?";
        params = [orderqueue.status, orderqueue.orderId];
    }

    const [result] = await pool.query(query, params);
    return result.affectedRows;
};