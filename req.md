2.2.2 Creating order history and voiding
Backend: Create endpoints to fetch past orders and to void/cancel a specific order (only allowed if status is “QUEUED”, not “PREPARING”)
Frontend: Add a “History” or “Void Order” view for cashier. Allow the cashier to select an active order and cancel it with a reason, updating the UI immediately.
