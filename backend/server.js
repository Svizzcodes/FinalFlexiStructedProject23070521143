const { MongoClient, ObjectId } = require('mongodb');
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const app = express();
app.use(cors());
app.use(bodyParser.json());

// ✅ Local MongoDB Compass connection string
const uri = "mongodb://127.0.0.1:27017"; 
const client = new MongoClient(uri);
const port = 5004;

let myDb;

// ✅ Connect to MongoDB Compass
async function connectToMongoDB() {
  try {
    await client.connect();
    myDb = client.db("palettepop");
    console.log("✅ Connected successfully to MongoDB (Compass local)");

    app.listen(port, () => {
      console.log("🚀 Server started at port : " + port);
    });

  } catch (error) {
    console.error("❌ Error connecting to MongoDB:", error);
  } 
}

connectToMongoDB();

// ✅ Health check
app.get("/", (req, res) => {
  res.send("Server running with MongoDB Compass ✅");
});

// ✅ Fetch all cars (demo route)
app.get("/allcars", async (req, res) => {
  try {
    const data = await myDb.collection("cars").find({});
    const carsArr = await data.toArray();
    res.send(carsArr);
  } catch (err) {
    console.error("Error fetching cars:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ✅ Create user (Signup)
app.post("/create", async (req, res) => {
  try {
    const { name, age, password, email } = req.body;

    // Check if user already exists
    const existingUser = await myDb.collection("user").findOne({ email });
    if (existingUser) {
      return res.status(400).json({ error: "User already exists" });
    }

    // Hash password
    const hashPassword = await bcrypt.hash(password, 10);

    // Insert user
    const userInserted = await myDb.collection("user").insertOne({
      name,
      age,
      email,
      password: hashPassword,
      createdAt: new Date(),
    });

    // Generate token
    const token = jwt.sign(
      { id: userInserted.insertedId, email },
      "my_secret_token",
      { expiresIn: "2h" }
    );

    res.status(201).json({
      message: "User created successfully",
      token,
      user: { name, email },
    });
  } catch (err) {
    console.error("Create user error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ✅ Login user
app.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await myDb.collection("user").findOne({ email });

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const isCorrect = await bcrypt.compare(password, user.password);
    if (!isCorrect) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const token = jwt.sign(
      { id: user._id, email: user.email },
      "my_secret_token",
      { expiresIn: "2h" }
    );

    res.status(200).json({
      message: "Login successful",
      token,
      user: { name: user.name, email: user.email },
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ✅ Get profile (for token verification)
app.get("/profile", async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "No token provided" });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, "my_secret_token");

    const user = await myDb.collection("user").findOne({ _id: new ObjectId(decoded.id) });
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    res.status(200).json({ name: user.name, email: user.email });
  } catch (error) {
    console.error("Profile error:", error);
    res.status(401).json({ error: "Invalid or expired token" });
  }
});

// ✅ Update user
app.put("/update/:id", async (req, res) => {
  try {
    const { name, age, status } = req.body;
    const { id } = req.params;

    const userUpdated = await myDb.collection("user").updateOne(
      { _id: new ObjectId(id) },
      { $set: { name, age, status } }
    );

    res.send(userUpdated);
  } catch (err) {
    console.error("Update user error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});


// ✅ PALETTE ROUTES (added below — nothing else touched)

// Create new palette (fixed to save logged-in user's email)
app.post("/palettes", async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, "my_secret_token");

    const { name, colors, isPublic = false, tags = [] } = req.body;

    if (!name || !colors || !Array.isArray(colors)) {
      return res.status(400).json({ error: "Invalid palette data" });
    }

    // Find the user from token
    const user = await myDb.collection("user").findOne({ _id: new ObjectId(decoded.id) });
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const newPalette = {
      name,
      colors,
      isPublic,
      tags,
      userEmail: user.email, // ✅ attach correct email
      createdAt: new Date(),
    };

    const result = await myDb.collection("palettes").insertOne(newPalette);

    res.status(201).json({
      message: "Palette created successfully",
      paletteId: result.insertedId,
    });
  } catch (error) {
    console.error("Error creating palette:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// Get palettes of logged-in user
app.get("/palettes/user", async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, "my_secret_token");

    const user = await myDb.collection("user").findOne({ _id: new ObjectId(decoded.id) });
    if (!user) return res.status(404).json({ error: "User not found" });

    const palettes = await myDb
      .collection("palettes")
      .find({ userEmail: user.email })
      .toArray();

    res.status(200).json(palettes);
  } catch (error) {
    console.error("Error fetching user palettes:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// Get public palettes
app.get("/palettes/public", async (req, res) => {
  try {
    const palettes = await myDb.collection("palettes").find({ isPublic: true }).toArray();
    res.status(200).json(palettes);
  } catch (error) {
    console.error("Error fetching public palettes:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// Update a palette
app.put("/palettes/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    const result = await myDb
      .collection("palettes")
      .updateOne({ _id: new ObjectId(id) }, { $set: updateData });

    if (result.modifiedCount === 0) {
      return res.status(404).json({ error: "Palette not found" });
    }

    res.status(200).json({ message: "Palette updated successfully" });
  } catch (error) {
    console.error("Error updating palette:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// Delete a palette
app.delete("/palettes/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const result = await myDb.collection("palettes").deleteOne({ _id: new ObjectId(id) });

    if (result.deletedCount === 0) {
      return res.status(404).json({ error: "Palette not found" });
    }

    res.status(200).json({ message: "Palette deleted successfully" });
  } catch (error) {
    console.error("Error deleting palette:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});