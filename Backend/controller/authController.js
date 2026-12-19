const User = require("../model/user");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

// SIGNUP
const signup = async (req, res) => {

    try {

        const { name, password } = req.body;
        const email = (req.body.email || "").trim();

        if (!name || !name.trim() || !email || !password) {

            return res.status(400).json({
                message: "Name, email and password are required"
            });

        }

        if (password.length < 6) {

            return res.status(400).json({
                message: "Password must be at least 6 characters"
            });

        }

        const existingUser = await User.findOne({ email });

        if (existingUser) {

            return res.status(400).json({
                message: "Email already exists"
            });

        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = new User({
            name: name.trim(),
            email,
            password: hashedPassword
        });

        await user.save();

        res.status(201).json({
            message: "User Registered Successfully"
        });

    } catch (error) {

        res.status(500).json({
            message: error.message
        });

    }

};
const login = async (req, res) => {

    try {

        const { password } = req.body;
        const email = (req.body.email || "").trim();

        if (!email || !password) {

            return res.status(400).json({
                message: "Please enter your email and password"
            });

        }

        const user = await User.findOne({ email });

        if (!user) {

            return res.status(404).json({
                message: "User Not Found! Please Sign Up"
            });

        }

        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {

            return res.status(400).json({
                message: "Invalid Password"
            });

        }
        
        // if(null){
        //     return res.status(400).json({
        //         message: "Please verify your email before logging in"
        //     });
        // }

        const token = jwt.sign(
            { id: user._id, email: user.email, name: user.name },
            process.env.JWT_SECRET,
            { expiresIn: "1h" }
        );

        

        res.status(200).json({
            message: "Login Successful",
            token,
            user_id: user._id,
            user_name: (user.name || "").split(' ')[0],
            full_name: user.name,
            email: user.email
        });

    } catch (error) {

        res.status(500).json({
            message: error.message
        });

    }

};
const forgotPassword = async (req, res) => {

    res.status(200).json({
        message: "Reset Password Link Sent"
    });

};
const resetPassword = async (req, res) => {

    res.status(200).json({
        message: "Password Reset Successful"
    });

};
const logout = async (req, res) => {

    res.status(200).json({
        message: "Logout Successful"
    });

};


module.exports = {
    signup,
    login,
    forgotPassword,
    resetPassword,
    logout
};