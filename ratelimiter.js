const requests = new Map();

module.exports = (limit, windowMs) => {
  return (req, res, next) => {
    const ip = req.ip;
    const now = Date.now();

    if (!requests.has(ip)) {
      requests.set(ip, []);
    }

    const timestamps = requests.get(ip).filter(ts => now - ts < windowMs);
    timestamps.push(now);
    requests.set(ip, timestamps);

    res.set("X-RateLimit-Limit", limit);
    res.set("X-RateLimit-Remaining", limit - timestamps.length);

    if (timestamps.length > limit) {
      return res
        .status(429)
        .set("Retry-After", Math.ceil(windowMs / 1000))
        .json({ error: "Too many requests" });
    }

    next();
  };
};
