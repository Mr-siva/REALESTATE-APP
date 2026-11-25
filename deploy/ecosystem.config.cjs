// PM2 process file for the API. On the server:
//   pm2 start ecosystem.config.cjs && pm2 save && pm2 startup   (run the command pm2 prints)
//   pm2 reload aurelia-api        # zero-downtime reload after each deploy
//   pm2 logs aurelia-api
module.exports = {
  apps: [
    {
      name: 'aurelia-api',
      cwd: '/home/deploy/aurelia/current/api',
      script: 'dist/server.js',
      node_args: '--env-file=/home/deploy/aurelia/shared/api.env',
      instances: 1, // node-cron daily report must run in exactly one process
      exec_mode: 'fork',
      max_memory_restart: '400M',
      env: { NODE_ENV: 'production' },
      out_file: '/home/deploy/aurelia/shared/logs/api.out.log',
      error_file: '/home/deploy/aurelia/shared/logs/api.err.log',
      time: true,
    },
  ],
};
