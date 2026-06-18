import bcrypt from "bcrypt";

const password = "123456";
const saltRounds = 10;

const hash = await bcrypt.hash(password, saltRounds);

console.log("Senha:", password);
console.log("Hash:", hash);