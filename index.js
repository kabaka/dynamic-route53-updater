var async = require('async');
var ipify = require('ipify');
var opts  = require('commander');
var Route53 = require('@aws-sdk/client-route-53');

// Route53 is a global service; SDK v2 needed no region for it, v3 does.
var route53 = new Route53.Route53Client({
  region: process.env.AWS_REGION || 'us-east-1'
});

function getIpAddress(opts, next) {
  ipify(function(err, ip, data) {
    next(err, opts, ip, data);
  });
}

function ipAddressReceived(opts, ipAddress, data, next) {
  var params = {
    HostedZoneId: opts.hostedZoneId,
    ChangeBatch: {
      Changes: [
        {
          Action: 'UPSERT',
          ResourceRecordSet: {
            Name: opts.name,
            Type: opts.type || 'A',
            ResourceRecords: [
              {
                Value: ipAddress
              }
            ],
            TTL: opts.ttl || 300
          }
        }
      ]
    }
  };

  route53
    .send(new Route53.ChangeResourceRecordSetsCommand(params))
    .then(function(data) {
      next(null, data);
    }, next);
}

opts
  .version('1.0.0')
  .option('-z, --hosted-zone-id <zoneId>', 'Route53 Hosted Zone ID')
  .option('-n, --name <name>', 'Resource Record Set Name')
  .option('-t, --type <type>', 'Resource Record Set Type (default: A)')
  .option('-T, --ttl <seconds>', 'Record Time-To-Live (default: 300)')
  .parse(process.argv);

async.waterfall(
  [
    function(next) {
      next(null, opts);
    },
    getIpAddress,
    ipAddressReceived
  ],
  function(error, result) {
    if (error) console.error(error, error.stack);
  }
);


