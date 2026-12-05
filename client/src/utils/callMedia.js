let pendingCallStream = null;

export const setPendingCallStream = (stream) => {
  pendingCallStream = stream;
};

export const takePendingCallStream = () => {
  const stream = pendingCallStream;
  pendingCallStream = null;
  return stream;
};
