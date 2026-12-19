const express = require("express");
const mysql = require("mysql2/promise");

const app = express();
app.use(express.json());

const db = mysql.createPool({
  host: "localhost",
  user: "root",
  password: "",
  database: "retail_store",
  dateStrings: true,
});

// Helper: run an ALTER query
const alter = (sql, message) => async (req, res) => {
  try {
    await db.query(sql);
    res.json({ message });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

app.post("/products/category", alter(
  "ALTER TABLE Products ADD COLUMN Category TEXT",
  "Category column added"
));

app.delete("/products/category", alter(
  "ALTER TABLE Products DROP COLUMN Category",
  "Category column removed"
));

app.patch("/suppliers/schema/contact", alter(
  "ALTER TABLE Suppliers MODIFY ContactNumber VARCHAR(15)",
  "ContactNumber changed to VARCHAR(15)"
));

app.patch("/products/schema/name", alter(
  "ALTER TABLE Products MODIFY ProductName TEXT NOT NULL",
  "ProductName is now NOT NULL"
));

app.get("/suppliers", async (req, res) => {
  const [rows] = await db.query("SELECT * FROM Suppliers");
  res.json(rows);
});

app.get("/products", async (req, res) => {
  const [rows] = await db.query("SELECT * FROM Products");
  res.json(rows);
});

app.get("/sales", async (req, res) => {
  const [rows] = await db.query("SELECT * FROM Sales");
  res.json(rows);
});

app.post("/suppliers", async (req, res) => {
  try {
    const { SupplierName, ContactNumber } = req.body;
    const [result] = await db.query(
      "INSERT INTO Suppliers (SupplierName, ContactNumber) VALUES (?, ?)",
      [SupplierName, ContactNumber]
    );
    res.status(201).json({ message: "Supplier added", id: result.insertId });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
// Retrieve a product by ID
app.get("/products/:id", async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM Products WHERE ProductID = ?",
      [req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ message: "Product not found" });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Update a product
app.patch("/products/:id", async (req, res) => {
  try {
    const { ProductName, Price, StockQuantity, SupplierID } = req.body;
    const [result] = await db.query(
      `UPDATE Products SET
         ProductName = COALESCE(?, ProductName),
         Price = COALESCE(?, Price),
         StockQuantity = COALESCE(?, StockQuantity),
         SupplierID = COALESCE(?, SupplierID)
       WHERE ProductID = ?`,
      [ProductName ?? null, Price ?? null, StockQuantity ?? null, SupplierID ?? null, req.params.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ message: "Product not found" });
    res.json({ message: "Product updated" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Delete a product
app.delete("/products/:id", async (req, res) => {
  try {
    const [result] = await db.query(
      "DELETE FROM Products WHERE ProductID = ?",
      [req.params.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ message: "Product not found" });
    res.json({ message: "Product deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
// Create a product
app.post("/products", async (req, res) => {
  try {
    const { ProductName, Price, StockQuantity, SupplierID } = req.body;
    const [result] = await db.query(
      "INSERT INTO Products (ProductName, Price, StockQuantity, SupplierID) VALUES (?, ?, ?, ?)",
      [ProductName, Price, StockQuantity, SupplierID]
    );
    res.status(201).json({ message: "Product added", id: result.insertId });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
// Update a supplier
app.patch("/suppliers/:id", async (req, res) => {
  try {
    const { SupplierName, ContactNumber } = req.body;
    const [result] = await db.query(
      `UPDATE Suppliers SET
         SupplierName = COALESCE(?, SupplierName),
         ContactNumber = COALESCE(?, ContactNumber)
       WHERE SupplierID = ?`,
      [SupplierName ?? null, ContactNumber ?? null, req.params.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ message: "Supplier not found" });
    res.json({ message: "Supplier updated" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Delete a supplier
app.delete("/suppliers/:id", async (req, res) => {
  try {
    const [result] = await db.query(
      "DELETE FROM Suppliers WHERE SupplierID = ?",
      [req.params.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ message: "Supplier not found" });
    res.json({ message: "Supplier deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
// Record a sale
app.post("/sales", async (req, res) => {
  try {
    const { ProductID, QuantitySold, SaleDate } = req.body;
    const [result] = await db.query(
      "INSERT INTO Sales (ProductID, QuantitySold, SaleDate) VALUES (?, ?, ?)",
      [ProductID, QuantitySold, SaleDate]
    );
    res.status(201).json({ message: "Sale recorded", id: result.insertId });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Retrieve sales for a specific product
app.get("/products/:id/sales", async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM Sales WHERE ProductID = ?",
      [req.params.id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
app.post("/seed", async (req, res) => {
  let conn;
  try {
    conn = await db.getConnection();
    await conn.beginTransaction();

    const [found] = await conn.query(
      "SELECT SupplierID FROM Suppliers WHERE SupplierName = ?", ["FreshFoods"]
    );
    if (found.length) {
      await conn.rollback();
      return res.status(409).json({ message: "Data already inserted" });
    }

    const [supplier] = await conn.query(
      "INSERT INTO Suppliers (SupplierName, ContactNumber) VALUES (?, ?)",
      ["FreshFoods", "01001234567"]
    );
    const sid = supplier.insertId;

    const insertProduct = "INSERT INTO Products (ProductName, Price, StockQuantity, SupplierID) VALUES (?, ?, ?, ?)";
    const [milk] = await conn.query(insertProduct, ["Milk", 15, 50, sid]);
    await conn.query(insertProduct, ["Bread", 10, 30, sid]);
    await conn.query(insertProduct, ["Eggs", 20, 40, sid]);

    await conn.query(
      "INSERT INTO Sales (ProductID, QuantitySold, SaleDate) VALUES (?, ?, ?)",
      [milk.insertId, 2, "2025-05-20"]
    );

    await conn.commit();
    res.status(201).json({ message: "Data inserted" });
  } catch (err) {
    if (conn) await conn.rollback();
    res.status(500).json({ message: err.message });
  } finally {
    if (conn) conn.release();
  }
});
const run = (sql) => async (req, res) => {
  try {
    const [result] = await db.query(sql);
    res.json(result);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 7. Update Bread price to 25
app.patch("/tasks/bread-price", run(
  "UPDATE Products SET Price = 25.00 WHERE ProductName = 'Bread'"
));

// 8. Delete Eggs
app.delete("/tasks/eggs", run(
  "DELETE FROM Products WHERE ProductName = 'Eggs'"
));

// 9. Total quantity sold for each product
app.get("/reports/total-sold", run(`
  SELECT p.ProductID, p.ProductName, COALESCE(SUM(s.QuantitySold), 0) AS TotalSold
  FROM Products p
  LEFT JOIN Sales s ON s.ProductID = p.ProductID
  GROUP BY p.ProductID, p.ProductName
`));

// 10. Product with the highest stock
app.get("/reports/highest-stock", run(`
  SELECT * FROM Products
  WHERE StockQuantity = (SELECT MAX(StockQuantity) FROM Products)
`));

// 11. Suppliers whose names start with F
app.get("/reports/suppliers-f", run(
  "SELECT * FROM Suppliers WHERE SupplierName LIKE 'F%'"
));

// 12. Products that have never been sold
app.get("/reports/never-sold", run(`
  SELECT p.* FROM Products p
  LEFT JOIN Sales s ON s.ProductID = p.ProductID
  WHERE s.SaleID IS NULL
`));

// 13. All sales with product name
app.get("/reports/sales", run(`
  SELECT p.ProductName, s.QuantitySold, s.SaleDate
  FROM Sales s
  JOIN Products p ON p.ProductID = s.ProductID
`));

async function initDB() {
  const conn = await mysql.createConnection({
    host: "localhost",
    user: "root",
    password: "",
  });
  await conn.query("CREATE DATABASE IF NOT EXISTS retail_store");
  await conn.end();

  await db.query(`CREATE TABLE IF NOT EXISTS Suppliers (
    SupplierID INT AUTO_INCREMENT PRIMARY KEY,
    SupplierName TEXT,
    ContactNumber TEXT
  )`);

  await db.query(`CREATE TABLE IF NOT EXISTS Products (
    ProductID INT AUTO_INCREMENT PRIMARY KEY,
    ProductName TEXT,
    Price DECIMAL(10,2),
    StockQuantity INT,
    SupplierID INT,
    FOREIGN KEY (SupplierID) REFERENCES Suppliers(SupplierID)
  )`);

  await db.query(`CREATE TABLE IF NOT EXISTS Sales (
    SaleID INT AUTO_INCREMENT PRIMARY KEY,
    ProductID INT,
    QuantitySold INT,
    SaleDate DATE,
    FOREIGN KEY (ProductID) REFERENCES Products(ProductID)
  )`);
}

async function start() {
  try {
    await initDB();
    console.log("Database and tables are ready");
    app.listen(3000, () => console.log("Server running on port 3000"));
  } catch (err) {
    console.log("Connection failed:", err.code, err.message);
  }
}

start();