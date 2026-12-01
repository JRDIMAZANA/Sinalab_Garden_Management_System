
import { useState, useEffect } from "react";
import { QRCodeCanvas } from "qrcode.react";

const QRRegistrationContainer = ({ onBack }) => {

    const [employeeName, setEmployeeName] = useState("");
    const [employees, setEmployees] = useState([]);
    const API_URL = "http://127.0.0.1:3000/employee-account";

    // GET EMPLOYEES FROM DATABASE
    const getEmployees = async () => {
        try {
            const response = await fetch(`${API_URL}/all`);
            if (!response.ok) {
                throw new Error("Failed to fetch employees");
            }
            const data = await response.json();
            setEmployees(data);
        } catch (error) {
            console.log("Fetch Error:", error.message);
        }
    };

    // LOAD EMPLOYEES WHEN PAGE OPENS
    useEffect(() => {
        const fetchData = async () => {
            await getEmployees();
        };
        fetchData();
    }, []);

    // CREATE EMPLOYEE AND QR CODE
    const createQR = async () => {
        if (!employeeName.trim()) {
            alert("Please enter an employee name!");
            return;
        }
        try {
            const response = await fetch(`${API_URL}/`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    Employee_Name: employeeName
                })
            });
            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.error || "Failed to register employee");
            }
            alert("Employee successfully registered!");
            setEmployeeName("");
            // Refresh table
            await getEmployees();
        } catch (error) {
            alert(error.message);
            console.log(error);
        }
    };

    // REMOVE EMPLOYEE FROM DATABASE
    const removeEmployee = async (id) => {
        if (!window.confirm("Are you sure you want to remove this employee?")) {
            return;
        }
        try {
            const response = await fetch(`${API_URL}/${id}`, {
                method: "DELETE"
            });
            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.error || "Failed to remove employee");
            }
            alert("Employee successfully removed!");
            await getEmployees();
        } catch (error) {
            alert(error.message);
            console.log(error);
        }
    };
    return (
        <>
            <h1 className="h1">The QR Registration</h1>
            <div id="Name_Registration">
                <input
                    className="input"
                    type="text"
                    placeholder="Enter the Employee Name"
                    value={employeeName}
                    onChange={(e) => setEmployeeName(e.target.value)}
                />
                <button
                    className="button"
                    onClick={createQR}
                >
                    Create QR Code
                </button>
            </div>
            <table className="table">
                <thead>
                    <tr>
                        <th className="th">Employee_ID</th>
                        <th className="th">Employee_Name</th>
                        <th className="th">QR Code</th>
                        <th className="th">Removal Action</th>
                    </tr>
                </thead>
                <tbody>
                    {employees.map((employee) => (
                        <tr key={employee.Employee_ID}>
                            <td className="td">{employee.Employee_ID}</td>
                            <td className="td">{employee.Employee_Name}</td>
                            <td className="td">
                                <QRCodeCanvas
                                    value={String(employee.Employee_QR_Code)}
                                    size={100}
                                    level="H"
                                />
                            </td>
                            <td className="td">
                                <button
                                    className="button"
                                    onClick={() => removeEmployee(employee.Employee_ID)}
                                >
                                    Remove
                                </button>
                            </td>
                        </tr>
                    ))}
                    {employees.length === 0 && (
                        <tr>
                            <td className="td" colSpan="4">
                                No registered employees.
                            </td>
                        </tr>
                    )}
                </tbody>
            </table>
            <button
                className="button"
                onClick={onBack}
            >
                Return to Attendance Page
            </button>
        </>
    );
};

export default QRRegistrationContainer;
