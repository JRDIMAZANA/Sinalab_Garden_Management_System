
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

  // FILTER ATTENDANCE RECORDS
  const filteredData = data.filter((employees) => {

    const matchesDate =
      !date || employees.Date === date;

    const matchesEmployee =
      !employee || String(employees.Employee_ID) === employee;

    return matchesDate && matchesEmployee;
  });

  // SORT: MOST RECENT RECORD FIRST
  const sortedData = [...filteredData].sort((a, b) => {
    const dateA = new Date(`${a.Date}T${a.TimeIn}`);
    const dateB = new Date(`${b.Date}T${b.TimeIn}`);

    return dateB - dateA;
  });

  // GROUP RECORDS BY DATE
  const groupedData = {};

  sortedData.forEach((employees) => {
    if (!groupedData[employees.Date]) {
      groupedData[employees.Date] = [];
    }

    groupedData[employees.Date].push(employees);
  });

  // SORT DATES: NEWEST DATE FIRST
  const sortedDates = Object.keys(groupedData).sort((a, b) => {
    return b.localeCompare(a);
  });

  return (
    <>
      <h1>Attendance System Tab</h1>

      <article id="Selection">

        {/* DATE SELECTOR */}
        <div className="Selector">
          <input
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
            name="Employee Name"
            id="employee_selection"
            value={employee}
            onChange={(e) => setEmployee(e.target.value)}
          >
            <option value="">Select Employee</option>

            {[...new Map(
              data.map((employees) => [
                employees.Employee_ID,
                employees
              ])
            ).values()].map((employees) => (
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

      {/* ATTENDANCE TABLES SEPARATED BY DATE */}
      {sortedDates.length > 0 ? (

        sortedDates.map((attendanceDate) => (

          <section key={attendanceDate}>

            <h2>
              Attendance Date:{" "}
              {new Date(attendanceDate + "T00:00:00").toLocaleDateString(
                "en-US",
                {
                  year: "numeric",
                  month: "long",
                  day: "numeric"
                }
              )}
            </h2>

            <table id="MainTable">

              <thead>
                <tr>
                  <th>Employee_ID</th>
                  <th>Employee_Name</th>
                  <th>TimeIn</th>
                  <th>Date</th>
                </tr>
              </thead>

              <tbody>

                {groupedData[attendanceDate].map((employees, index) => (

                  <tr
                    key={`${employees.Employee_ID}-${employees.Date}-${employees.TimeIn}-${index}`}
                  >
                    <td>{employees.Employee_ID}</td>
                    <td>{employees.Employee_Name}</td>
                    <td>{employees.TimeIn}</td>
                    <td>{employees.Date}</td>
                  </tr>

                ))}

              </tbody>

            </table>

          </section>

        ))

      ) : (

        <p>No employee records available.</p>

      )}

      {/* BUTTONS */}
      <div className="button_container">

        <button onClick={onQrScan}>
          Qr Scan
        </button>

        <button onClick={onQrRegistration}>
          Qr Registration
        </button>

        <button onClick={onLogout}>
          Logout
        </button>

      </div>

    </>
  );
};

export default MainContainer;
