
import express from 'express';
import * as employeeAccountController from '../controllers/employeeAccountController.js'

const employeeAccountRoutes = express.Router();

// READ
employeeAccountRoutes.get(
    '/all',
    employeeAccountController.fetchAllAccounts
);

// CREATE
employeeAccountRoutes.post(
    '/',
    employeeAccountController.createAccount
);

// DELETE
employeeAccountRoutes.delete(
    '/:id',
    employeeAccountController.deleteAccount
);

export default employeeAccountRoutes;
