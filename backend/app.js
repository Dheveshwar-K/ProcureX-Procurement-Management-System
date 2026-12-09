import express from "express"
import helmet from "helmet"
import errorHandler from "./middleware/errorHandler.js"
import userRouter from "./route/userRouter.js"
import cors from "cors";
import cookieParser from "cookie-parser";
import aiRouter from './route/aiRouter.js'; 


const app = express();
//app.use(cors({
   // origin:"http://localhost:5173"
//}))
app.use(cors({
    origin: "http://localhost:5173",
    credentials: true
}));  
//read json data from request body 
app.use(express.json()); 
app.use("/api/ai",aiRouter); 
//read cookies
app.use(cookieParser());
// Adding Security to the App
app.use(helmet())

app.get("/health", (req, res) => {
    res.status(200).json({ status: "ok" });
});

app.use("/api/users", userRouter)


//simple API route
app.get("/api/user", (req,res)=>{
    res.json({
        "message":"User API Routes"
    })
})



app.get("/api/test",(req,res,next)=>{
    next(new Error("demo error"))
}) 

app.use(errorHandler)

export default app 
