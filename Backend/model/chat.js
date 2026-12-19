const { Schema, model } = require("mongoose");

const chatSchema = new Schema(
{
    myId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    contactId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    messages: [{
        type: Schema.Types.ObjectId,
        ref: "Message"
    }],

    // "Clear chat" is per user: userId -> time they cleared it.
    // Messages older than that are hidden for that user only.
    clearedAt: {
        type: Map,
        of: Date,
        default: {}
    }
},
{
    timestamps: true
});

module.exports = model("Chat", chatSchema);
