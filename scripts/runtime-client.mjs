// SPDX-License-Identifier: Apache-2.0
import http from "node:http";
// Low-level requests preserve an explicit Host header; fetch may replace it.
export function httpStatus(url, options = {}) {
  return new Promise((resolve,reject)=>{
    const request=http.request(url,{...options,timeout:4000},response=>{
      response.resume(); resolve(response.statusCode);
    });
    request.on("timeout",()=>request.destroy(new Error("request_timeout")));
    request.on("error",reject); request.end();
  });
}
