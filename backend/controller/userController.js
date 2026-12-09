// import { uploadToCloudinary } from "../utils/uploadToCloudinary.js";
import User from "../model/User.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import logger from "../utils/logger.js";

// GET all users
export const getUsers = async (req, res) => {
  try {
    const users = await User.find();
    //audit log
    logger.info("All users fetched")
    res.status(200).json(users);
  } catch (err) { 
    logger.error("error in delete user",{
     error:err.message ,
     email:req.body.email
    })
    res.status(500).json({ message: err.message });
  }
};

// POST - Add user
export const addUser = async (req, res) => {
  try {
    let imageUrl = "";
    let imagePublicId = "";
    if(req.file){
      const result = await uploadToCloudinary(req.file.buffer);
      imageUrl = result.secure_url;
      imagePublicId = result.public_id;
    }
    const user = await User.create({
      name: req.body.name,
      email: req.body.email,
      department: req.body.department,
      age: req.body.age,
      password: await bcrypt.hash(req.body.password, 10),
      imageUrl: imageUrl,
      imagePublicId: imagePublicId
    });
    //audit log
    logger.info("User Added",{
      userId : user._id
    })
    if(!user){
      return res.status(400).json({
        message: "Failed to create user"
      });
    }else{
      return  res.status(201).json({
        message: "User created successfully",user
      });
    }
  }catch (err) {
    logger.error("Error adding user",{
      error:err.message,
      email:req.body.email
    });
    res.status(500).json({ message: err.message });
  }
}

// GET one user
export const getUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    res.status(200).json(user);
  } catch (err) { 
    logger.error("error in delete user",{
     error:err.message ,
     email:req.body.email
    })
    res.status(500).json({ message: err.message });
  }
};

// PUT - Update user
export const updateUser = async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!user) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    logger.info("User Updated",{
      userId : user._id
    }) 

  res.status(200).json(user);
  } catch (err) { 
    logger.error("error in delete user",{
     error:err.message ,
     email:req.body.email
    })
    res.status(400).json({ message: err.message });
  }
};

// DELETE user
export const deleteUser = async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);

    if (!user) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    logger.info("User Deleted",{
      userId : user._id
    })

    res.status(200).json({
      message: "Deleted successfully"
    });
  } catch (err) {
    logger.error("error in delete user",{
     error:err.message ,
     email:req.body.email
    })
    res.status(500).json({ message: err.message });
  }
};

export const registerUser = async (req, res) => {
  try{

    const hashedPassword = await bcrypt.hash(req.body.password, 10)

    const user = await User.create({
      name : req.body.name,
      email : req.body.email,
      department : req.body.department,
      age : req.body.age,
      password : hashedPassword,
      role : "user"
    })

    logger.info("User Registered",{
      userId : user._id
    })

    res.status(201).json({
      message : "User registered successfully",
    })
  }catch(error){ 
    logger.error("Error registering user",{
     error:error.message ,
     email:req.body.email
    })
    res.status(500).json({
      message : error.message
    })
  }
}

//User Login
export const loginUser = async (req,res) => {
  try {
    const user = await User.findOne({email: req.body.email}).select("+password")

    if(!user){
      return res.status(404).json({
        message: "User not found"
      })
    }

    const isMatch = await bcrypt.compare( req.body.password, user.password)
    
    if(!isMatch){
      return res.status(401).json({
        message : "Invalid Password"
      })
    }

    logger.info("User logged in",{
      userId : user._id, email : user.email
    })
    
    //Create JWT token
    const token = jwt.sign({ id: user._id, name: user.name , role : user.role}, process.env.JWT_SECRET, { expiresIn: '1d' });

    //Store token in HTTPOnly cookie
    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      maxAge: 24 * 60 * 60 * 1000 // 1 day
    })

    res.json({
      success: true,
      message: "Login successful"
    })
    
  }catch(error){
  console.log("Login error:", error.message);
  logger.error("error in delete user",{
     error:err.message ,
     email:req.body.email
    })
  return res.status(500).json({
    message: error.message
  });
  }
}

//Get profile
export const getProfile = async (req,res) => {
  try{

    const user = await User.findById(req.user.id).select("-password")

    res.json({
      success: true,
      user
    })

  }catch(error){
    logger.error("error in delete user",{
     error:err.message ,
     email:req.body.email
    })
    return res.status(500).json({
      message: error.message
    })

  }
}
