// server.ts
import express from "express";
import cors from "cors";
import multer from "multer";
import path from "path";
import mongoose from "mongoose";
import * as dotenv from "dotenv";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

dotenv.config();
const app = express();
const PORT = process.env.PORTNO || 5000;

const __dirname = path.resolve();
app.use(cors());
app.use(express.json());

// ✅ Use memory storage for multer
const upload = multer({ storage: multer.memoryStorage() });

// ✅ Connect to MongoDB
mongoose
  .connect(process.env.MONGO_URI!, {})
  .then(() => console.log("✅ Connected to MongoDB"))
  .catch((err) => console.error("❌ MongoDB connection error:", err));

// ✅ Schemas
const userSchema = new mongoose.Schema({
  full_name: String,
  username: String,
  email: String,
  password: String,
  phone_number: String,
  address: String,
});

const lostItemSchema = new mongoose.Schema({
  itemName: String,
  category: String,
  description: String,
  lastSeenLocation: String,
  dateLost: Date,
  contactInfo: String,
  phone_number: String,
  address: String,
  username: String,
  image: String, // base64 image string
});

const foundItemSchema = new mongoose.Schema({
  item_name: String,
  category: String,
  description: String,
  found_location: String,
  date_found: Date,
  contact_info: String,
  phone_number: String,
  address: String,
  image: String, // base64 image string
});

const User = mongoose.model("User", userSchema);
const LostItem = mongoose.model("LostItem", lostItemSchema);
const FoundItem = mongoose.model("FoundItem", foundItemSchema);

// ✅ Signup
app.post("/api/signup", async (req, res) => {
  const { full_name, username, email, password, phone_number, address } =
    req.body;
  if (
    !full_name ||
    !username ||
    !email ||
    !password ||
    !phone_number ||
    !address
  )
    return res.status(400).json({ message: "All fields are required" });

  const existingUser = await User.findOne({ email });
  if (existingUser)
    return res.status(409).json({ message: "User already exists" });

  const hashedPassword = await bcrypt.hash(password, 10);
  const user = new User({
    full_name,
    username,
    email,
    password: hashedPassword,
    phone_number,
    address,
  });
  await user.save();

  res.status(201).json({ message: "✅ User registered successfully" });
});

// ✅ Login
app.post("/api/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ message: "Email and password are required" });

  const user = await User.findOne({ email });
  if (!user || !(await bcrypt.compare(password, user.password)))
    return res.status(401).json({ message: "Invalid email or password" });

  const token = jwt.sign(
    { id: user._id, username: user.username, email: user.email },
    process.env.JWT_SECRET!,
    { expiresIn: "3h" }
  );

  res.status(200).json({
    message: "✅ Login successful",
    token,
    user: { id: user._id, username: user.username, email: user.email },
  });
});

// ✅ Create Lost Item
app.post("/api/lost-items", upload.single("image"), async (req, res) => {
  try {
    const {
      itemName,
      category,
      description,
      lastSeenLocation,
      dateLost,
      contactInfo,
      phone_number,
      address,
      username,
    } = req.body;

    const image = req.file
      ? `data:${req.file.mimetype};base64,${req.file.buffer.toString("base64")}`
      : null;

    const item = new LostItem({
      itemName,
      category,
      description,
      lastSeenLocation,
      dateLost: new Date(dateLost),
      contactInfo,
      phone_number,
      address,
      username,
      image,
    });

    await item.save();
    res.status(201).json({
      message: "✅ Lost item reported successfully",
      itemId: item._id,
    });
  } catch (err) {
    console.error("❌ Error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
});

// ✅ Get Lost Items by username
app.get("/api/lost-items-all/:username", async (req, res) => {
  const items = await LostItem.find({ username: req.params.username }).sort({
    dateLost: -1,
  });
  res.status(200).json(items);
});

// ✅ Get Lost Item by ID
app.get("/api/lost-items/:id", async (req, res) => {
  const item = await LostItem.findById(req.params.id);
  if (!item) return res.status(404).json({ message: "Item not found" });
  // console.log("✅ Item found:", item);
  res.status(200).json(item);
});

// ✅ Delete Lost Item
app.delete("/api/lost-items/:id", async (req, res) => {
  await LostItem.findByIdAndDelete(req.params.id);
  res.status(200).json({ message: "✅ Item deleted successfully" });
});

// ✅ PUT /api/lost-items/:id
app.put("/api/lost-items/:id", upload.single("image"), async (req, res) => {
  try {
    const itemId = req.params.id;
    const {
      itemName,
      category,
      description,
      lastSeenLocation,
      dateLost,
      contactInfo,
      phone_number,
      address,
      username,
    } = req.body;

    // Optional image update
    const image = req.file
      ? `data:${req.file.mimetype};base64,${req.file.buffer.toString("base64")}`
      : undefined;

    const updateData: any = {
      itemName,
      category,
      description,
      lastSeenLocation,
      dateLost: new Date(dateLost),
      contactInfo,
      phone_number,
      address,
      username,
    };

    if (image) updateData.image = image;

    const updatedItem = await LostItem.findByIdAndUpdate(itemId, updateData, {
      new: true,
    });

    if (!updatedItem) {
      return res.status(404).json({ message: "Item not found" });
    }

    res
      .status(200)
      .json({ message: "✅ Item updated successfully", updatedItem });
  } catch (error) {
    console.error("❌ Error updating item:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

// ✅ Create Found Item
app.post("/api/found-items", upload.single("image"), async (req, res) => {
  try {
    const {
      item_name,
      category,
      description,
      found_location,
      date_found,
      contact_info,
      phone_number,
      address,
    } = req.body;

    const image = req.file
      ? `data:${req.file.mimetype};base64,${req.file.buffer.toString("base64")}`
      : null;

    const item = new FoundItem({
      item_name,
      category,
      description,
      found_location,
      date_found: new Date(date_found),
      contact_info,
      phone_number,
      address,
      image,
    });

    await item.save();
    res.status(201).json({
      message: "✅ Found item reported successfully",
      itemId: item._id,
    });
  } catch (err) {
    console.error("❌ Error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
});

// ✅ Get All Found Items
app.get("/api/found-items", async (req, res) => {
  const items = await FoundItem.find().sort({ date_found: -1 });
  res.status(200).json(items);
});

// ✅ Get Found Item by ID
app.get("/api/found-items/:id", async (req, res) => {
  const item = await FoundItem.findById(req.params.id);
  if (!item) return res.status(404).json({ message: "Item not found" });
  res.status(200).json(item);
});

// ✅ Delete Found Item
app.delete("/api/found-items/:id", async (req, res) => {
  await FoundItem.findByIdAndDelete(req.params.id);
  res.status(200).json({ message: "✅ Item deleted successfully" });
});

// ✅ PUT /api/found-items/:id
app.put("/api/found-items/:id", upload.single("image"), async (req, res) => {
  try {
    const itemId = req.params.id;
    const {
      item_name,
      category,
      description,
      found_location,
      date_found,
      contact_info,
      phone_number,
      address,
    } = req.body;

    // Optional image update
    const image = req.file
      ? `data:${req.file.mimetype};base64,${req.file.buffer.toString("base64")}`
      : undefined;

    const updateData: any = {
      item_name,
      category,
      description,
      found_location,
      date_found: new Date(date_found),
      contact_info,
      phone_number,
      address,
    };

    if (image) updateData.image = image;

    const updatedItem = await FoundItem.findByIdAndUpdate(itemId, updateData, { new: true });

    if (!updatedItem) {
      return res.status(404).json({ message: "Item not found" });
    }

    res.status(200).json({ message: "✅ Found item updated successfully", updatedItem });
  } catch (error) {
    console.error("❌ Error updating found item:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});


// ✅ Start Server
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});
