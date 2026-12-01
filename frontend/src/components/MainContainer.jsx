
import { useState, useEffect } from "react";

const MainContainer = ({ data, onLogout, onQrRegistration, onQrScan }) => {

  const [time, setTime] = useState(new Date());
  const [date, setDate] = useState("");
  const [employee, setEmployee] = useState("");

  // REAL-TIME CLOCK
  useEffect(() => {
    const timer = setInterval(() => {
      setTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // FILTER
  const filteredData = data.filter((employees) => {

    const matchesDate =
      !date || employees.Date === date;

    const matchesEmployee =
      !employee || String(employees.Employee_ID) === employee;

    return matchesDate && matchesEmployee;
  });

  return (
    <>
      <h1 className="h1">Attendance System Tab</h1>

      <article id="Selection">

        {/* DATE SELECTOR */}
        <div className="Selector">
          <input
            className="input"
            type="date"
            name="Calendar"
            id="calendar"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>

        {/* EMPLOYEE SELECTOR */}
        <div className="Selector">
          <select
            className="input"
            name="Employee Name"
            id="employee_selection"
            value={employee}
            onChange={(e) => setEmployee(e.target.value)}
          >
            <option value="">Select Employee</option>

            {data.map((employees) => (
              <option
                key={employees.Employee_ID}
                value={employees.Employee_ID}
              >
                {employees.Employee_Name}
              </option>
            ))}
          </select>
        </div>

        {/* REAL-TIME CLOCK */}
        <div className="Selector">
          {time.toLocaleTimeString()}
        </div>

      </article>

      {/* ATTENDANCE TABLE */}
      <table className="table" id="MainTable">

        <thead>
          <tr>
            <th className="th">Employee_ID</th>
            <th className="th">Employee_Name</th>
            <th className="th">TimeIn</th>
            <th className="th">Date</th>
          </tr>
        </thead>

        <tbody>
          {filteredData.length > 0 ? (
            filteredData.map((employees) => (
              <tr key={employees.Employee_ID}>
                <td className="td">{employees.Employee_ID}</td>
                <td className="td">{employees.Employee_Name}</td>
                <td className="td">{employees.TimeIn}</td>
                <td className="td">{employees.Date}</td>
              </tr>
            ))
          ) : (
            <tr>
              <td className="td" colSpan="4">
                No employee records available.
              </td>
            </tr>
          )}
        </tbody>

      </table>

      {/* BUTTONS */}
      <div>
        <button className="button" onClick={onQrScan}>
          Qr Scan
        </button>
        <button className="button" onClick={onQrRegistration}>
          Qr Registration
        </button>
        <button className="button" onClick={onLogout}>
          Logout
        </button>
      </div>
    </>
  );
};

export default MainContainer;
