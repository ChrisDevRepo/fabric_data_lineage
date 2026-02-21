const { merge } = require('webpack-merge');
const baseConfig = require('../webpack.config.js');
const express = require("express");
const Webpack = require("webpack");
const { registerDevServerApis, registerDevServerComponents } = require('.'); // Import our dev server functions


// Map .env variables to DEV_AAD_CONFIG_* format expected by manifestApi.js
// This follows the Microsoft Fabric Extensibility Toolkit pattern
process.env.DEV_AAD_CONFIG_FE_APPID = process.env.FRONTEND_APPID;
process.env.DEV_AAD_CONFIG_BE_APPID = process.env.BACKEND_APPID;
process.env.DEV_AAD_CONFIG_BE_AUDIENCE= ""


console.log('********************   Development Configuration   *******************');
console.log('process.env.DEV_AAD_CONFIG_FE_APPID: ' + process.env.DEV_AAD_CONFIG_FE_APPID);
console.log('process.env.DEV_AAD_CONFIG_BE_APPID: ' + process.env.DEV_AAD_CONFIG_BE_APPID);
console.log('process.env.DEV_AAD_CONFIG_BE_AUDIENCE: ' + process.env.DEV_AAD_CONFIG_BE_AUDIENCE);
console.log('*********************************************************************');


module.exports = merge(baseConfig, {
    mode: "development",
    devtool: "source-map",
    cache: {
        type: 'filesystem',
        allowCollectingMemory: true,
        buildDependencies: {
            config: [__filename, require.resolve('../webpack.config.js')],
        },
        version: require('../package.json').version,
    },
    plugins: [
        new Webpack.DefinePlugin({
            "process.env.DEV_AAD_CONFIG_FE_APPID": JSON.stringify(process.env.DEV_AAD_CONFIG_FE_APPID),
            "process.env.DEV_AAD_CONFIG_BE_APPID": JSON.stringify(process.env.DEV_AAD_CONFIG_BE_APPID),
            "process.env.DEV_AAD_CONFIG_BE_AUDIENCE": JSON.stringify(process.env.DEV_AAD_CONFIG_BE_AUDIENCE),
        }),
    ],
    devServer: {
        port: 60006,
        host: '127.0.0.1',
        open: false,
        historyApiFallback: true,
        client: {
            overlay: {
                runtimeErrors: (error) => {
                    // W3C spec: ResizeObserver deferred notifications are informational,
                    // not application errors. The browser handles the loop by deferring
                    // observations to the next frame. See: webpack-dev-server#4777
                    if (error?.message?.includes('ResizeObserver loop')) {
                        return false;
                    }
                    return true;
                },
            },
        },
        headers: {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET,OPTIONS",
            "Access-Control-Allow-Headers": "*"
        },
        setupMiddlewares: function (middlewares, devServer) {
            console.log('*********************************************************************');
            console.log('****             DevServer is listening on port 60006            ****');
            console.log('*********************************************************************');

            // Add JSON body parsing middleware for our APIs
            devServer.app.use(express.json());
            
            // Add global CORS middleware
            devServer.app.use((req, res, next) => {
                res.header('Access-Control-Allow-Origin', '*');
                res.header('Access-Control-Allow-Methods', 'GET, PUT, POST, DELETE, OPTIONS');
                res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, Content-Length, X-Requested-With');
                
                // Handle preflight requests
                if (req.method === 'OPTIONS') {
                    res.sendStatus(204);
                } else {
                    next();
                }
            });
            
            // Register the manifest API from our extracted implementation
            registerDevServerApis(devServer.app);
            
            // Register dev server components and log playground availability
            registerDevServerComponents();

            return middlewares;
        },
    }
});