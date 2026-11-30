import jwt from "jsonwebtoken";

const genToken = (user)=>{

    const secret = process.env.JWT_SECRET;

    // there is only the id of the user in the payload, and the secret is used to sign the token. The token will expire in 1 day. we can also use the user's data in generating the token like name, email, etc. but it is not recommended to use sensitive data in the token. we can also use the user's role in generating the token but it is not recommended to use sensitive data in the token. 
    const token = jwt.sign({id:user._id},secret,{expiresIn:"1d"});

    return token;
}

export {genToken}; 