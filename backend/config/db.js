// Code to connect with DB 
import mongoose from "mongoose"; 
async function connectDB(){
    try{
        await mongoose.connect(process.env.MONGO_URL); 
        console.log("MongoDB connected Successfully ... ");  
    }
<<<<<<<< HEAD:Full Stack Intern/backend/config/db.js
    catch (error) {
        console.log("DataBase connection failed ...", error.message);
        throw error;
}
========
    catch(error){
        console.log("DataBase connection failed ... "); 
        console.log(error.message); 
    }
>>>>>>>> bb1536efcd269682b450eb6633f03ed74314df82:backend/config/db.js
} 
export default connectDB; 
