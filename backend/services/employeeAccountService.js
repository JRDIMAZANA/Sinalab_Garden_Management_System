
import * as employeeAccountModel from '../models/employeeAccountModel.js';
import ValidationError from '../utils/ValidationError.js';

// Fetch all employee accounts
export const fetchAllAccounts = async () => {
    return await employeeAccountModel.fetchAllAccounts();
};

// Register employee

export const createAccount = async (employee) => {
    if (!employee.Employee_Name || !employee.Employee_Name.trim()) {
        throw new ValidationError(400, "Employee name is required!");
    }

    const employeeName = employee.Employee_Name.trim();

    // CHECK IF EMPLOYEE NAME ALREADY EXISTS
    const existingEmployees = await employeeAccountModel.findAccountByName(employeeName);

    if (existingEmployees.length > 0) {
        throw new ValidationError(409, "Employee name already exists!");
    }

    const Employee_ID = await employeeAccountModel.insertAccount({
        Employee_Name: employeeName
    });

    return {
        Employee_ID,
        Employee_Name: employeeName,
        Employee_QR_Code: String(Employee_ID)
    };
};


// Delete employee account
export const deleteAccount = async (Employee_ID) => {

    if (!Employee_ID) {
        throw new ValidationError(
            400,
            "Employee ID is required!"
        );
    }

    const existing =
        await employeeAccountModel.findAccountById(Employee_ID);

    if (existing.length === 0) {
        throw new ValidationError(
            404,
            "Employee account does not exist!"
        );
    }

    return await employeeAccountModel.deleteAccount(Employee_ID);
};
