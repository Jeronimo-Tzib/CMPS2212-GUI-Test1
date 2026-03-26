// TMDB configuration used by app.js 
const CONFIG = window.CONFIG || {
  API_KEY: "c3a5e7e731590cd3fa7d36136481d923",

  // app.js uses this in the auth header
  ACCESS_TOKEN: "eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiJjM2E1ZTdlNzMxNTkwY2QzZmE3ZDM2MTM2NDgxZDkyMyIsIm5iZiI6MTc3MzgxMTk0Mi44MjgsInN1YiI6IjY5YmEzOGU2NzM1MGNhNDYwYjIxZWM4MyIsInNjb3BlcyI6WyJhcGlfcmVhZCJdLCJ2ZXJzaW9uIjoxfQ.PVz8Dz9jD3wlNhlQyLvwETIZzZGeYXhYeSI5WwWA7lM",

  BASE_URL: "https://api.themoviedb.org/3",

  // app.js builds image URLs
  IMG_BASE: "https://image.tmdb.org/t/p",
};

// Ensure window.CONFIG is present too
window.CONFIG = CONFIG;

