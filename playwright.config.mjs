import {defineConfig,devices} from '@playwright/test';
export default defineConfig({
 testDir:'./frontend/tests/browser',
 fullyParallel:false,workers:1,retries:0,
 reporter:[['list'],['html',{open:'never'}]],
 use:{baseURL:'http://127.0.0.1:3179',headless:true,trace:'retain-on-failure',screenshot:'only-on-failure',
  launchOptions:process.env.VN_CHROMIUM_PATH?{executablePath:process.env.VN_CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']}:{}},
 projects:[{name:'desktop',use:{...devices['Desktop Chrome']}},{name:'mobile',use:{...devices['Pixel 7']}}],
 webServer:{command:'npm start',url:'http://127.0.0.1:3179/api/health',env:{DB_PATH:':memory:',PORT:'3179',HOST:'127.0.0.1'},reuseExistingServer:false,timeout:30000}
});
