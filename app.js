const express = require('express');
const app = express();
const path = require('path');
const cookieparser = require('cookie-parser');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

// REQUIRING USER MODEL
const UserModel = require('./models/user');
// REQUIRING POST MODEL
const PostSchema = require('./models/post');

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.set("view engine", "ejs");

app.use(express.static(path.join(__dirname, 'public')));

app.use(cookieparser());

// MAIN PAGE ROUTE
app.get("/", (req, res) => {
    res.render("index.ejs")
});

// FOR REGISTER USER
app.post("/register", async function (req, res) {
    let { username, name, age, email, password } = req.body;
    let UserPresence = await UserModel.findOne({ email: req.body.email });
    if (UserPresence) return res.send("You Exits!");

    // FOR ENCRYPT PASSWORD
    bcrypt.genSalt(10, function (err, salt) {
        bcrypt.hash(password, salt, async function (err, hash) {
            let HashPassword = hash;
            let CreateUser = await UserModel.create({
                username,
                name,
                age,
                email,
                password: HashPassword
            });
            let token = jwt.sign({ email: email, userid: CreateUser._id }, "secret");
            res.cookie("token", token);
            res.send("Its Created!");
        });
    });
});

// FOR LOGIN USER VIEW ROUTE
app.get("/login", (req, res) => {
    res.render("login.ejs");
});

// FOR LOGIN USER POST ROUTE
app.post("/login", async (req, res) => {
    let { email, password } = req.body;
    let FindedUser = await UserModel.findOne({ email: email });
    if (!FindedUser) return res.send("Something Went Wrong");

    bcrypt.compare(password, FindedUser.password, function (err, result) {
        if (result) {
            let token = jwt.sign({ email: FindedUser.email, userid: FindedUser._id }, "secret");
            res.cookie("token", token);
            res.send("You Are Login!");
        }
        else res.render("login.ejs");
    });
});

// LOGIN MIDDLE-WARE
function LoggedIn(req, res, next) {

    const token = req.cookies.token;

    if (!token) {
        res.send("Login Please!");
    }

    else {
        data = jwt.verify(token, "secret");
        req.user = data;
        next();
    }
}

// FOR POSTING OF USERS POST ROUTE AND IN USERS WE ARE PUSHING THE POST-ID AFTER GENERATING THE POST AND IN POST WE INSERT USER-ID IN POSTS BY FINDING THE RELEVEANT USER THAT IS POSTING THE POST.
app.post("/create-post", LoggedIn, async (req, res) => {
    let { content } = req.body;
    // WHOSE PERSON IS LOGGED-IN
    let user = await UserModel.findOne({ email: req.user.email });

    // FOR CREATING POSTS.
    let post_model = await PostSchema.create({
        user: user._id,
        content,
    });

    user.posts.push(post_model._id);
    await user.save();

    user = await UserModel.findOne({ email: req.user.email }).populate("posts");

    res.render("profile.ejs", { user });

});

// FOR PROFILE
app.get("/profile", LoggedIn, async (req, res) => {
    let user = await UserModel.findOne({ email: req.user.email }).populate("posts");
    res.render("profile.ejs", { user });
});

// FOR LIKES
app.get("/like/:id", LoggedIn, async (req, res) => {
    let post = await PostSchema.findOne({ _id: req.params.id }).populate("user");

    if (post.likes.indexOf(req.user.userid) === -1) {
        post.likes.push(req.user.userid);
    }
    else {
        post.likes.splice(post.likes.indexOf(req.user.userid), 1);
    }
    await post.save();
    res.send("Its Done!");
});

// FOR EDIT
app.get("/edit/:id", LoggedIn, async (req, res) => {
    let post = await PostSchema.findOne({ _id: req.params.id }).populate("user");
    res.render("edit.ejs", { post });
});

// FOR UPDATING POST
app.post("/edit-post/:id", async (req, res) => {
    let { content } = req.body;
    let post = await PostSchema.findOneAndUpdate({ _id: req.params.id }, {content: req.body.content});
    res.send("Its Updated");
});

// FOR LOGOUT
app.post("/logout", (req, res) => {
    res.cookie("token", "");
    res.redirect("/");
});

// APP LISTENING PORT
app.listen(3000, function () {
    console.log("App Running On Port:3000")
});