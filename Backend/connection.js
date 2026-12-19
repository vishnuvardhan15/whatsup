const mongoose = require('mongoose')
const dotenv = require('dotenv');
dotenv.config();

const dbConnection = async()=>{
    try{
        await mongoose.connect(process.env.MONGODB_URL);
        console.log('db connected successfully')
    }catch(err){
        console.log('db connection failed:', err.message);
        throw err; // index.js stops the server: it can't work without a database
    }
}

module.exports = dbConnection;