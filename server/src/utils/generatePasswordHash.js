import bcrypt from "bcrypt";

// Script utilitario para gerar manualmente um hash bcrypt de senha de teste.
const password = "123456";
const saltRounds = 10;

const hash = await bcrypt.hash(password, saltRounds);

console.log("Senha:", password);
console.log("Hash:", hash);
