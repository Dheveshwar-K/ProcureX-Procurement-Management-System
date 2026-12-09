import express from "express"
import { getUsers, addUser, getUser, updateUser,deleteUser, registerUser, loginUser } from "../controller/userController.js"
import validateSchema from "../middleware/validateSchema.js"
import upload from "../middleware/upload.js"
import { getProfile } from "../controller/userController.js"
import authMiddleware from "../middleware/authMiddleWare.js"
import roleMiddleWare from "../middleware/roleMiddleWare.js" 
const router =express.Router()
router.post("/register", registerUser)
router.post("/login", loginUser)
router.get("/profile", authMiddleware, getProfile)
// //  router.get("/",getUsers)
// //  router.post("/",upload.single("file"),authMiddleware,roleMiddleWare ,validateSchema, addUser) 
// // admin and user can access list ... 
// // router.post("/",authMiddleware,roleMiddleWare,validateSchema, addUser)
// router.post("/",authMiddleware,roleMiddleWare("admin"), addUser)
// router.get("/",authMiddleware,roleMiddleWare("admin","user"),getUsers);  
// router.put("/:id",authMiddleware,roleMiddleWare("admin"),updateUser); 
// router.delete("/:id",authMiddleware,roleMiddleWare("admin"),deleteUser); 
// router.get("/:id",getUser)
// //  router.put("/:id", validateSchema, updateUser) 
// //  router.delete("/:id",deleteUser)
 
//  router.post("/upload", upload.single("file"), (req, res) => {
//     if(!req.file){
//         return res.status(400).json({ error: "No file uploaded." })
//     }else{
//         res.status(200).json({ message: "File uploaded successfully.", file: req.file })
//     }
//  })
router.post("/",addUser); 
router.get("/",getUsers); 
router.put("/:id",updateUser); 
router.delete("/:id",deleteUser);
router.get("/:id",getUser);  


 export default router 