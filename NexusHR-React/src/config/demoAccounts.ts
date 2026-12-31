// The "Demo accounts" box on the login page. Change the emails only here.
// Never add passwords: everybody can read the files of a website.
export const DEMO_ACCOUNTS = [
  { role: 'Admin', email: 'admin@nexushr.com' },
  { role: 'HR', email: 'kavita.rao@nexushr.example' },
  { role: 'Manager', email: 'priya.nair@nexushr.example' },
  { role: 'Employee', email: 'rohit.sharma@nexushr.example' },
]

// Set VITE_SHOW_DEMO_ACCOUNTS=false to hide the box. Vite reads it during the build, so build again after a change.
export const SHOW_DEMO_ACCOUNTS = import.meta.env.VITE_SHOW_DEMO_ACCOUNTS !== 'false'
