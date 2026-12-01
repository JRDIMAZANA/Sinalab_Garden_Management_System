import express from "express";
import cors from "cors";

import cashierRoutes from './routes/cashierRoutes.js';
import queueRoutes from './routes/queueRoutes.js';
import employeeRoutes from "./routes/employeeRoutes.js";
import employeeAccountRoutes from "./routes/employeeAccountRoutes.js";


let corsOptions = {
    origin:"http://localhost:5173"
};

//create express app
const app = express();

app.use(express.json());
app.use(cors(corsOptions));

app.use('/cashier', cashierRoutes);
app.use('/orderqueue', queueRoutes);
app.use('/employee', employeeRoutes);
app.use('/employee-account', employeeAccountRoutes);

try {
    const port = 3000;
    app.listen(port, () => {
        console.log(`listening to port ${port}...`);
    });
} catch (e) {
    console.log(e);
}










