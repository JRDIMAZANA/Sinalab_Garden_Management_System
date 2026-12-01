
import * as employeeAccountService from '../services/employeeAccountService.js';

// Fetch all accounts
export const fetchAllAccounts = async (req, res) => {
    try {
        const employees =
            await employeeAccountService.fetchAllAccounts();

        res.status(200).json(employees);

    } catch (e) {
        console.log(e);

        res.status(e.statusCode || 500).json({
            error: e.message
        });
    }
};

// Register account
export const createAccount = async (req, res) => {
    try {
        const employee =
            await employeeAccountService.createAccount(req.body);

        res.status(201).json({
            success: true,
            message: "Employee account successfully created!",
            employee
        });

    } catch (e) {
        console.log(e);

        res.status(e.statusCode || 500).json({
            error: e.message
        });
    }
};

// Delete account
export const deleteAccount = async (req, res) => {
    try {
        const Employee_ID = Number(req.params.id);

        await employeeAccountService.deleteAccount(Employee_ID);

        res.status(200).json({
            success: true,
            message: "Employee account successfully deleted!"
        });

    } catch (e) {
        console.log(e);

        res.status(e.statusCode || 500).json({
            error: e.message
        });
    }
};
