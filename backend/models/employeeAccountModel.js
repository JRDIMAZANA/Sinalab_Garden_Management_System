
import pool from '../config/db.js';


export const fetchAllAccounts = async () => {
    const [rows] = await pool.query(
        `SELECT Employee_ID, Employee_Name, Employee_QR_Code
        FROM employeeaccount`
    );

    return rows;
};


export const findAccountById = async (Employee_ID) => {
    const [rows] = await pool.query(
        `SELECT * FROM employeeaccount
        WHERE Employee_ID = ?`,
        [Employee_ID]
    );

    return rows;
};


export const insertAccount = async (employee) => {
    const [result] = await pool.query(
        `INSERT INTO employeeaccount
        (Employee_Name)
        VALUES (?)`,
        [employee.Employee_Name]
    );

    const Employee_ID = result.insertId;


    await pool.query(
        `UPDATE employeeaccount
        SET Employee_QR_Code = ?
        WHERE Employee_ID = ?`,
        [String(Employee_ID), Employee_ID]
    );

    return Employee_ID;
};


export const deleteAccount = async (Employee_ID) => {
    const [result] = await pool.query(
        `DELETE FROM employeeaccount
        WHERE Employee_ID = ?`,
        [Employee_ID]
    );

    return result.affectedRows;
};

export const findAccountByName = async (Employee_Name) => {
    const [rows] = await pool.query(
        `SELECT * FROM employeeaccount
        WHERE LOWER(TRIM(Employee_Name)) = LOWER(TRIM(?))`,
        [Employee_Name]
    );

    return rows;
};

