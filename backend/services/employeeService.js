import * as employeeModel from '../models/employeeModel.js';
import ValidationError from '../utils/ValidationError.js';
import * as employeeAccountModel from '../models/employeeAccountModel.js';




export const fetchAllEmployees = async () => {
    const employees = await employeeModel.fetchAllEmployees();
    return employees;
};

const doesEmployeeExist = async (employee) => {

    let existing;

    if (Object.hasOwn(employee, 'Employee_ID')) {
        existing = await employeeModel.findEmployeeById(
            employee.Employee_ID
        );
    } else {
        existing = await employeeModel.findEmployeeByName(employee);
    }

    return existing.length > 0;
};


export const createEmployee = async (employee) => {

    if (!employee.Employee_Name) {
        throw new ValidationError(400, "Employee name is required!");
    }

    const existing = await doesEmployeeExist(employee);

    if (existing) {
        throw new ValidationError(409, "Employee already exists!");
    }

    const EmployeeID = await employeeModel.insert(employee);

    return EmployeeID;
};


export const updateEmployee = async (employee) => {

    if (!employee.Employee_ID) {
        throw new ValidationError(400, "Employee ID is required!");
    }

    if (!employee.Employee_Name) {
        throw new ValidationError(400, "Employee name is required!");
    }

    const existing = await doesEmployeeExist(employee);

    if (!existing) {
        throw new ValidationError(404, "Employee does not exist!");
    }

    const updatedEmployee = await employeeModel.update(employee);

    return updatedEmployee;
};


export const deleteEmployee = async (Employee_ID) => {

    if (!Employee_ID) {
        throw new ValidationError(400, "Employee ID is required!");
    }

    const existing = await doesEmployeeExist({
        Employee_ID
    });

    if (!existing) {
        throw new ValidationError(404, "Employee does not exist!");
    }

    const deletedEmployee = await employeeModel.remove(Employee_ID);

    return deletedEmployee;
};


export const recordAttendance = async (Employee_ID) => {

    const id = Number(Employee_ID);

    if (!Number.isInteger(id) || id <= 0) {
        throw new ValidationError(400, "Invalid QR Code!");
    }


    const employee = await employeeAccountModel.findAccountById(id);

    if (employee.length === 0) {
        throw new ValidationError(404, "Employee not found!");
    }


    const existingAttendance = await employeeModel.findAttendanceToday(
        employee[0].Employee_ID
    );

    if (existingAttendance.length > 0) {
        throw new ValidationError(
            409,
            "Attendance already recorded for today!"
        );
    }


    await employeeModel.insertAttendance({
        Employee_ID: employee[0].Employee_ID,
        Employee_Name: employee[0].Employee_Name
    });

    return employee[0];
};
