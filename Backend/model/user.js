const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({

    name: {
        type: String
    },

    email: {
        type: String,
        required: true,
        unique: true
    },

    password: {
        type: String,
        required: true
    },

    googleId: {
        type: String
    },
    contacts: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    }],

    // Updated when the user's last socket disconnects ("last seen at ...")
    lastSeen: {
        type: Date
    },

});

module.exports = mongoose.model("User", userSchema);
