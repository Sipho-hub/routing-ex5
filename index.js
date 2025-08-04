import express from "express";
import { Pool } from "pg"; // if you want MySQL, use mysql2 or similar
import bodyParser from "body-parser";

const app = express();
app.use(bodyParser.json());

// Configure your DB connection via environment variables or hardcode for testing
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || "postgresql://user:password@localhost:5432/mydb"
});

// Utility to handle query errors
const tryQuery = async (res, fn) => {
  try {
    await fn();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
};

/* ---------- PRODUCTS ROUTES ---------- */

// a. GET /products - return all products
app.get("/products", async (req, res) => {
  await tryQuery(res, async () => {
    const result = await pool.query("SELECT * FROM products ORDER BY id");
    res.json(result.rows);
  });
});

// b. GET /products/:id - return single product by primary key
app.get("/products/:id", async (req, res) => {
  const { id } = req.params;
  await tryQuery(res, async () => {
    const result = await pool.query("SELECT * FROM products WHERE id = $1", [id]);
    if (result.rowCount === 0) return res.status(404).json({ error: "Product not found" });
    res.json(result.rows[0]);
  });
});

// c. POST /products - insert new product
app.post("/products", async (req, res) => {
  const { name, description, price } = req.body;
  if (!name || price == null) {
    return res.status(400).json({ error: "Missing required fields: name and price" });
  }
  await tryQuery(res, async () => {
    const result = await pool.query(
      `INSERT INTO products (name, description, price)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [name, description || null, price]
    );
    res.status(201).json(result.rows[0]);
  });
});

// d. DELETE /products/:id - delete product by primary key
app.delete("/products/:id", async (req, res) => {
  const { id } = req.params;
  await tryQuery(res, async () => {
    const result = await pool.query("DELETE FROM products WHERE id = $1 RETURNING *", [id]);
    if (result.rowCount === 0) return res.status(404).json({ error: "Product not found" });
    res.json({ deleted: result.rows[0] });
  });
});

// e. PUT /products/:id - update product by primary key
app.put("/products/:id", async (req, res) => {
  const { id } = req.params;
  const { name, description, price } = req.body;
  await tryQuery(res, async () => {
    // Build dynamic set clause
    const fields = [];
    const values = [];
    let idx = 1;
    if (name !== undefined) {
      fields.push(`name = $${idx++}`);
      values.push(name);
    }
    if (description !== undefined) {
      fields.push(`description = $${idx++}`);
      values.push(description);
    }
    if (price !== undefined) {
      fields.push(`price = $${idx++}`);
      values.push(price);
    }
    if (fields.length === 0) {
      return res.status(400).json({ error: "No fields provided to update" });
    }
    // update updated_at
    fields.push(`updated_at = NOW()`);

    const query = `
      UPDATE products SET ${fields.join(", ")}
      WHERE id = $${idx}
      RETURNING *`;
    values.push(id);

    const result = await pool.query(query, values);
    if (result.rowCount === 0) return res.status(404).json({ error: "Product not found" });
    res.json(result.rows[0]);
  });
});

/* ---------- USERS ROUTES ---------- */

// f. GET /users - all users
app.get("/users", async (req, res) => {
  await tryQuery(res, async () => {
    const result = await pool.query("SELECT * FROM users ORDER BY id");
    res.json(result.rows);
  });
});

// g. GET /users/:id - single user by primary key
app.get("/users/:id", async (req, res) => {
  const { id } = req.params;
  await tryQuery(res, async () => {
    const result = await pool.query("SELECT * FROM users WHERE id = $1", [id]);
    if (result.rowCount === 0) return res.status(404).json({ error: "User not found" });
    res.json(result.rows[0]);
  });
});

// h. POST /users - insert new user
app.post("/users", async (req, res) => {
  const { username, email, full_name } = req.body;
  if (!username || !email) {
    return res.status(400).json({ error: "Missing required fields: username and email" });
  }
  await tryQuery(res, async () => {
    const result = await pool.query(
      `INSERT INTO users (username, email, full_name)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [username, email, full_name || null]
    );
    res.status(201).json(result.rows[0]);
  });
});

// i. DELETE /users/:id - delete user by primary key
app.delete("/users/:id", async (req, res) => {
  const { id } = req.params;
  await tryQuery(res, async () => {
    const result = await pool.query("DELETE FROM users WHERE id = $1 RETURNING *", [id]);
    if (result.rowCount === 0) return res.status(404).json({ error: "User not found" });
    res.json({ deleted: result.rows[0] });
  });
});

// Optional: PUT /users/:id to update user (not asked but often needed)
app.put("/users/:id", async (req, res) => {
  const { id } = req.params;
  const { username, email, full_name } = req.body;
  await tryQuery(res, async () => {
    const fields = [];
    const values = [];
    let idx = 1;
    if (username !== undefined) {
      fields.push(`username = $${idx++}`);
      values.push(username);
    }
    if (email !== undefined) {
      fields.push(`email = $${idx++}`);
      values.push(email);
    }
    if (full_name !== undefined) {
      fields.push(`full_name = $${idx++}`);
      values.push(full_name);
    }
    if (fields.length === 0) {
      return res.status(400).json({ error: "No fields provided to update" });
    }
    fields.push(`updated_at = NOW()`);
    const query = `
      UPDATE users SET ${fields.join(", ")}
      WHERE id = $${idx}
      RETURNING *`;
    values.push(id);
    const result = await pool.query(query, values);
    if (result.rowCount === 0) return res.status(404).json({ error: "User not found" });
    res.json(result.rows[0]);
  });
});

/* ---------- START SERVER ---------- */

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`API listening on port ${PORT}`);
});
