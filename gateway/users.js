// Daftar user untuk belajar. Password semua akun: rahasia123
// Yang disimpan adalah hash bcrypt, bukan password aslinya.
export const users = [
{
id: 1,
username: 'budi',
name: 'Budi Santoso',
role: 'customer',
passwordHash: '$2b$10$rjjVjTLgiqQPpryjz9MH5uh0WOqHbfrrEmUOYIgKbLdojFx2ra3k.',
},
{
id: 2,
username: 'siti',
name: 'Siti Rahma',
role: 'customer',
passwordHash: '$2b$10$rjjVjTLgiqQPpryjz9MH5uh0WOqHbfrrEmUOYIgKbLdojFx2ra3k.',
},
{
id: 3,
username: 'admin',
name: 'Admin Toko',
role: 'admin',
passwordHash: '$2b$10$rjjVjTLgiqQPpryjz9MH5uh0WOqHbfrrEmUOYIgKbLdojFx2ra3k.',
},
]
export function findUser(username) {
return users.find((user) => user.username === username)
}