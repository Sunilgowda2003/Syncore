
const ICE_SERVERS = {
    iceServers: [
        {
            urls: "stun:stun.l.google.com:19302"
        },
        {
            urls: "stun:stun1.l.google.com:19302"
        }
    ]
};

export const createCallService = ({
    sendCallSignal,
    onRemoteStream,
    onRemoteCameraStream,
    onRemoteScreenStream,
    onCallEnded,
    onIceConnectionStateChange,
    onScreenSharingChange
}) => {
    let peerConnection = null;
    let localStream = null;
    let remoteStream = null;
    let remoteCameraStream = null;
    let remoteScreenStream = null;
    let activeCall = null;
    let pendingIceCandidates = [];
    let screenStream = null;
    let cameraTrack = null;
    let cameraTransceiver = null;
    let screenTransceiver = null;
    let cameraSender = null;
    let screenSender = null;

    const createPeerConnection = () => {
        if (peerConnection) {
            peerConnection.close();
        }

        peerConnection = new RTCPeerConnection(ICE_SERVERS);

// Separate streams for receiving remote media.
remoteStream = new MediaStream();
remoteCameraStream = new MediaStream();
remoteScreenStream = new MediaStream();




peerConnection.ontrack = (event) => {
    const track = event.track;
    const incomingMid = event.transceiver?.mid;
const cameraMid = cameraTransceiver?.mid;
const screenMid = screenTransceiver?.mid;

    console.log("SYNC0RE REMOTE TRACK:", {
        kind: track.kind,
        id: track.id,
        mid: incomingMid,
        cameraMid,
        screenMid,
        readyState: track.readyState,
        muted: track.muted,
        streams: event.streams.length
    });

    track.onunmute = () => {
        console.log("REMOTE TRACK UNMUTED:", {
            kind: track.kind,
            mid: incomingMid
        });
    };

    // Incoming audio
    if (track.kind === "audio") {
        if (!remoteStream.getTracks().includes(track)) {
            remoteStream.addTrack(track);
        }

        onRemoteStream?.(remoteStream);
        return;
    }

    // Map incoming video using the negotiated transceiver.
if (track.kind === "video") {
    const transceivers = peerConnection.getTransceivers();

    const videoTransceivers = transceivers.filter(
    (transceiver) =>
        transceiver.mid !== null &&
        transceiver.receiver.track?.kind === "video"
);
    console.table(
    peerConnection.getTransceivers().map((t, index) => ({
        index,
        mid: t.mid,
        kind: t.receiver.track?.kind,
        trackId: t.receiver.track?.id,
        direction: t.direction,
        currentDirection: t.currentDirection,
        senderTrack: t.sender.track?.kind ?? null
    }))
);

    const videoIndex = videoTransceivers.indexOf(event.transceiver);

    console.log("REMOTE VIDEO TRANSCEIVER MAPPING:", {
        incomingMid,
        videoIndex,
        videoTransceiverCount: videoTransceivers.length
    });

    if (videoIndex === 0) {
        if (!remoteCameraStream.getTracks().includes(track)) {
            remoteCameraStream.addTrack(track);
        }

        if (!remoteStream.getTracks().includes(track)) {
            remoteStream.addTrack(track);
        }

        onRemoteCameraStream?.(remoteCameraStream);
        onRemoteStream?.(remoteStream);

        console.log("REMOTE CAMERA MAPPED:", {
            mid: incomingMid,
            trackId: track.id
        });

        return;
    }

    if (videoIndex === 1) {
        if (!remoteScreenStream.getTracks().includes(track)) {
            remoteScreenStream.addTrack(track);
        }

        onRemoteScreenStream?.(remoteScreenStream);

        console.log("REMOTE SCREEN MAPPED:", {
            mid: incomingMid,
            trackId: track.id
        });

        return;
    }

    console.warn("UNMAPPED REMOTE VIDEO TRACK:", {
        mid: incomingMid,
        videoIndex,
        trackId: track.id
    });
}

    // Incoming screen-share video
    if (
        track.kind === "video" &&
        incomingMid != null &&
        screenMid != null &&
        incomingMid === screenMid
    ) {
        if (!remoteScreenStream.getTracks().includes(track)) {
            remoteScreenStream.addTrack(track);
        }

        onRemoteScreenStream?.(remoteScreenStream);

        console.log("REMOTE SCREEN MAPPED:", {
            mid: incomingMid,
            trackId: track.id
        });

        return;
    }

    console.warn("UNMAPPED REMOTE VIDEO TRACK:", {
        mid: incomingMid,
        cameraMid,
        screenMid,
        trackId: track.id
    });
};

peerConnection.oniceconnectionstatechange = () => {
    console.log("ICE STATE:", peerConnection.iceConnectionState);

    onIceConnectionStateChange?.(
        peerConnection.iceConnectionState
    );
};

peerConnection.onconnectionstatechange = () => {
    console.log("PEER STATE:", peerConnection.connectionState);

    if (peerConnection.connectionState === "connected") {

        // Check outgoing camera video.
        setTimeout(async () => {
            if (!cameraSender) return;

            const stats = await cameraSender.getStats();

            const videoStats = Array.from(stats.values())
                .filter(stat =>
                    stat.type === "outbound-rtp" &&
                    (stat.kind === "video" || stat.mediaType === "video")
                );

            console.log("CAMERA OUTBOUND RTP AFTER CONNECT:", videoStats);
        }, 2000);

        // Check incoming camera video.
        setTimeout(async () => {
            if (!peerConnection) return;

            const stats = await peerConnection.getStats();

            const incomingVideo = Array.from(stats.values())
                .filter(stat =>
                    stat.type === "inbound-rtp" &&
                    (stat.kind === "video" || stat.mediaType === "video")
                );

            console.log("REMOTE CAMERA INBOUND RTP:", incomingVideo);
        }, 3000);
    }
};


peerConnection.onicegatheringstatechange = () => {
    console.log("ICE GATHERING:", peerConnection.iceGatheringState);
};

        peerConnection.onicecandidate = (event) => {
    if (event.candidate && activeCall) {
        sendCallSignal({
            conversationId: activeCall.conversationId,
            targetUserId: activeCall.targetUserId,
            type: "ICE_CANDIDATE",
            callType: activeCall.callType,
            candidate: event.candidate.candidate,
            sdpMid: event.candidate.sdpMid,
            sdpMLineIndex: event.candidate.sdpMLineIndex
        });
    }
};

        return peerConnection;
    };


    const startLocalMedia = async (callType) => {
        try {
            const constraints = {
                audio: true,
                video: callType === "VIDEO"
            };

            localStream = await navigator.mediaDevices.getUserMedia(
                constraints
            );

            return localStream;
        } catch (error) {
            console.error("Failed to access microphone or camera:", error);
            throw error;
        }
    };

    const stopLocalMedia = () => {
        if (localStream) {
            localStream.getTracks().forEach((track) => {
                track.stop();
            });

            localStream = null;
        }
    };

    const getLocalStream = () => localStream;

    const startScreenSharing = async () => {
    if (!peerConnection || !localStream || !activeCall) {
        throw new Error("No active call available");
    }

    if (activeCall.callType !== "VIDEO") {
        throw new Error("Screen sharing is available only during video calls");
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
        throw new Error("Screen sharing is not supported in this browser");
    }

    if (screenStream) {
        return screenStream;
    }

    try {
        cameraTrack = localStream.getVideoTracks()[0];

        if (!cameraTrack) {
            throw new Error("Camera track not found");
        }

        screenStream = await navigator.mediaDevices.getDisplayMedia({
            video: true,
            audio: false
        });

        const screenTrack = screenStream.getVideoTracks()[0];
        const screenVideo = document.createElement("video");

screenVideo.srcObject = screenStream;
screenVideo.muted = true;
screenVideo.autoplay = true;
screenVideo.playsInline = true;

await screenVideo.play();

console.log("SCREEN CAPTURE VIDEO CHECK:", {
    videoWidth: screenVideo.videoWidth,
    videoHeight: screenVideo.videoHeight,
    paused: screenVideo.paused,
    readyState: screenVideo.readyState
});

        console.log("SCREEN TRACK SETTINGS:", {
    readyState: screenTrack.readyState,
    enabled: screenTrack.enabled,
    muted: screenTrack.muted,
    settings: screenTrack.getSettings()
});

screenTrack.addEventListener("unmute", () => {
    console.log("SCREEN TRACK UNMUTED");
});

        if (!screenSender) {
    throw new Error("Screen sender not initialized");
}

await screenSender.replaceTrack(screenTrack);
console.log("SCREEN SHARE TRANSMISSION CHECK:", {
    trackId: screenTrack.id,
    trackState: screenTrack.readyState,
    trackEnabled: screenTrack.enabled,
    senderTrackId: screenSender.track?.id,
    senderTrackState: screenSender.track?.readyState,
    senderMid: screenTransceiver?.mid,
    connectionState: peerConnection.connectionState,
    signalingState: peerConnection.signalingState,
    iceConnectionState: peerConnection.iceConnectionState
});
const screenStats = await screenSender.getStats();

setTimeout(async () => {
    const screenStats = await screenSender.getStats();

    screenStats.forEach((stat) => {
        if (stat.type === "outbound-rtp") {
            console.log("DELAYED SCREEN OUTBOUND STATS:", {
                kind: stat.kind,
                mediaType: stat.mediaType,
                mid: stat.mid,
                bytesSent: stat.bytesSent,
                framesEncoded: stat.framesEncoded,
                framesSent: stat.framesSent,
                packetsSent: stat.packetsSent
            });
        }
    });
}, 5000);
        onScreenSharingChange?.(true, screenStream);

        screenTrack.onended = () => {
            stopScreenSharing().catch((error) => {
                console.error("Failed to restore camera:", error);
            });
        };

        return screenStream;

    } catch (error) {
        screenStream?.getTracks().forEach((track) => track.stop());
        screenStream = null;
        cameraTrack = null;

        console.error("Screen sharing failed:", error);
        throw error;
    }
};

const stopScreenSharing = async () => {
    if (!screenStream) {
        return false;
    }

    const streamToStop = screenStream;

    // Clear the reference first to prevent duplicate stop handling.
    screenStream = null;

    streamToStop.getVideoTracks().forEach((track) => {
        track.onended = null;
        track.stop();
    });

    try {
        if (peerConnection && screenSender) {
    await screenSender.replaceTrack(null);
    }

        onScreenSharingChange?.(false, localStream);
        cameraTrack = null;
        return true;

    } catch (error) {
        console.error("Failed to restore camera:", error);
        cameraTrack = null;
        throw error;
    }
};

   const addLocalTracks = async () => {
    if (!localStream || !peerConnection) {
        throw new Error("Local media or peer connection is unavailable");
    }

        if (cameraSender || screenSender) {
        console.warn("Local tracks already added to this peer connection");
        return;
    }

    // 1. Add microphone first.
    localStream.getAudioTracks().forEach((track) => {
        peerConnection.addTrack(track, localStream);
    });

    // 2. Add camera as a real negotiated video sender.
    const videoTrack = localStream.getVideoTracks()[0];

    if (videoTrack) {
        cameraSender = peerConnection.addTrack(
            videoTrack,
            localStream
        );

        cameraTransceiver = peerConnection
            .getTransceivers()
            .find((transceiver) => transceiver.sender === cameraSender);

        // 3. Create a separate sender for screen sharing.
        screenTransceiver = peerConnection.addTransceiver("video", {
            direction: "sendrecv"
        });

        screenSender = screenTransceiver.sender;
    }

    console.log("LOCAL MEDIA TRANSMISSION SETUP:", {
        audioTracks: localStream.getAudioTracks().length,
        videoTracks: localStream.getVideoTracks().length,
        cameraMid: cameraTransceiver?.mid ?? null,
        screenMid: screenTransceiver?.mid ?? null,
        cameraSenderReady: Boolean(cameraSender),
        screenSenderReady: Boolean(screenSender)
    });
};


    const setCallContext = ({
    conversationId,
    targetUserId,
    callType
}) => {
    activeCall = {
        conversationId,
        targetUserId,
        callType
    };
};

    const createOffer = async ({
        conversationId,
        targetUserId,
        callType
    }) => {
        // STORE CURRENT CALL DETAILS
    activeCall = {
        conversationId,
        targetUserId,
        callType
    };
        if (!peerConnection) {
            throw new Error("Peer connection is not initialized");
        }

        const offer = await peerConnection.createOffer();

        await peerConnection.setLocalDescription(offer);
        console.log("===== LOCAL OFFER SDP =====");
console.log(peerConnection.localDescription.sdp);
console.log("===========================");

        sendCallSignal({
            conversationId,
            targetUserId,
            type: "OFFER",
            callType,
            sdp: offer.sdp
        });
    };

    const handleOffer = async (signal) => {
        if (!peerConnection) {
            throw new Error("Peer connection is not initialized");
        }

        activeCall = {
            conversationId: signal.conversationId,
            targetUserId: signal.targetUserId,
            callType: signal.callType
        };

        // Process ICE candidates received before the offer.
        await peerConnection.setRemoteDescription(
    new RTCSessionDescription({
        type: "offer",
        sdp: signal.sdp
    })
);
console.log("===== RECEIVED OFFER SDP =====");
console.log(peerConnection.remoteDescription.sdp);
console.log("==============================");

// Process ICE candidates after setting the remote description.
for (const candidate of pendingIceCandidates) {
    await peerConnection.addIceCandidate(
        new RTCIceCandidate(candidate)
    );
}

pendingIceCandidates = [];

console.log("ANDROID/ANSWERER VIDEO SENDER CHECK:");

peerConnection.getTransceivers().forEach((transceiver) => {
    console.log({
        mid: transceiver.mid,
        direction: transceiver.direction,
        senderTrackKind: transceiver.sender.track?.kind ?? null,
        senderTrackState: transceiver.sender.track?.readyState ?? null,
        senderTrackEnabled: transceiver.sender.track?.enabled ?? null
    });
});

        const answer = await peerConnection.createAnswer();

        await peerConnection.setLocalDescription(answer);
        console.log("ANSWERER TRANSCEIVER DIAGNOSTICS:");

peerConnection.getTransceivers().forEach((transceiver, index) => {
    console.log({
        index,
        mid: transceiver.mid,
        direction: transceiver.direction,
        currentDirection: transceiver.currentDirection,
        senderTrack: transceiver.sender.track?.kind || null,
        receiverTrack: transceiver.receiver.track?.kind || null
    });
});

        sendCallSignal({
            conversationId: signal.conversationId,
            targetUserId: signal.targetUserId,
            type: "ANSWER",
            callType: signal.callType,
            sdp: answer.sdp
        });
    };

    const handleAnswer = async (signal) => {
    if (!peerConnection) {
        throw new Error("Peer connection is not initialized");
    }

    await peerConnection.setRemoteDescription(
        new RTCSessionDescription({
            type: "answer",
            sdp: signal.sdp
        })
    );

    console.log("========== REMOTE ANSWER SDP ==========");
    console.log(peerConnection.remoteDescription.sdp);
    console.log("=======================================");

    // Process ICE candidates received before the answer.
    for (const candidate of pendingIceCandidates) {
        await peerConnection.addIceCandidate(
            new RTCIceCandidate(candidate)
        );
    }

    pendingIceCandidates = [];
};

const handleIceCandidate = async (signal) => {
    if (!peerConnection) {
        return;
    }

    const candidate = new RTCIceCandidate({
        candidate: signal.candidate,
        sdpMid: signal.sdpMid,
        sdpMLineIndex: signal.sdpMLineIndex
    });

    if (!peerConnection.remoteDescription) {
        pendingIceCandidates.push(candidate);
        return;
    }

    await peerConnection.addIceCandidate(candidate);
};

const endCall = () => {
        if (screenStream) {
        screenStream.getTracks().forEach((track) => {
            track.onended = null;
            track.stop();
        });

        screenStream = null;
        cameraTrack = null;
        onScreenSharingChange?.(false, null);
    }
    if (peerConnection) {
        peerConnection.ontrack = null;
        peerConnection.onicecandidate = null;
        peerConnection.oniceconnectionstatechange = null;

        peerConnection.close();
        peerConnection = null;
    }

    stopLocalMedia();

    // Stop remote media tracks.
remoteStream?.getTracks().forEach((track) => track.stop());
remoteScreenStream?.getTracks().forEach((track) => track.stop());

// Clear all remote streams.
remoteStream = null;
remoteCameraStream = null;
remoteScreenStream = null;

// Reset transceiver references.
cameraTransceiver = null;
screenTransceiver = null;
cameraSender = null;
screenSender = null;

pendingIceCandidates = [];
activeCall = null;

// Notify the UI that remote streams have ended.
onRemoteStream?.(null);
onRemoteCameraStream?.(null);
onRemoteScreenStream?.(null);

onCallEnded?.();
};
const toggleMicrophone = () => {
    if (!localStream) {
        console.warn("No active local audio stream");
        return null;
    }

    const audioTracks = localStream.getAudioTracks();

    if (audioTracks.length === 0) {
        console.warn("No microphone track available");
        return null;
    }

    const isEnabled = !audioTracks[0].enabled;

    audioTracks.forEach((track) => {
        track.enabled = isEnabled;
    });

    return isEnabled;
};

const toggleCamera = () => {
    if (!localStream) {
        console.warn("No active local video stream");
        return null;
    }

    const videoTracks = localStream.getVideoTracks();

    if (videoTracks.length === 0) {
        console.warn("No camera track available");
        return null;
    }

    const isEnabled = !videoTracks[0].enabled;

    videoTracks.forEach((track) => {
        track.enabled = isEnabled;
    });

    return isEnabled;
};


const switchCamera = async () => {
    if (!localStream || !peerConnection) {
        console.warn("Local stream or peer connection is missing");
        return false;
    }

    const currentVideoTrack = localStream.getVideoTracks()[0];

    if (!currentVideoTrack) {
        console.warn("No camera track available");
        return false;
    }

    let newStream = null;

    try {
        const wasCameraEnabled = currentVideoTrack.enabled;

        // Get available cameras.
        let devices = await navigator.mediaDevices.enumerateDevices();

        let cameras = devices.filter(
            (device) => device.kind === "videoinput"
        );

console.table(
    cameras.map((camera, index) => ({
        index,
        label: camera.label,
        deviceId: camera.deviceId
    }))
);

        if (cameras.length < 2) {
            console.warn("Only one camera is available on this device");
            return false;
        }

        const currentDeviceId =
            currentVideoTrack.getSettings().deviceId;

        // Select a different camera.
        let currentIndex = cameras.findIndex(
            (camera) => camera.deviceId === currentDeviceId
        );

        const nextIndex =
            currentIndex >= 0
                ? (currentIndex + 1) % cameras.length
                : 1;

        const nextCamera = cameras[nextIndex];

        // Release the current camera before opening the next one.
currentVideoTrack.stop();

newStream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
        deviceId: { exact: nextCamera.deviceId }
    }
});

        const newVideoTrack = newStream.getVideoTracks()[0];

        if (!newVideoTrack) {
            throw new Error("Unable to access the selected camera");
        }

        newVideoTrack.enabled = wasCameraEnabled;

        // Replace the camera track using the dedicated camera sender.
if (!cameraSender) {
    throw new Error("Camera sender not found");
}

await cameraSender.replaceTrack(newVideoTrack);

        // Update the existing local stream.
        localStream.removeTrack(currentVideoTrack);
        localStream.addTrack(newVideoTrack);

        return true;

    } catch (error) {
    console.error("Camera switch error:", error.name, error.message);

    newStream?.getTracks().forEach((track) => track.stop());

    return false;
}
};

    return {
    createPeerConnection,
    startLocalMedia,
    stopLocalMedia,
    getLocalStream,
    addLocalTracks,
    setCallContext,
    createOffer,
    handleOffer,
    handleAnswer,
    handleIceCandidate,
    endCall,
    toggleMicrophone,
    toggleCamera,
    switchCamera,
    startScreenSharing,
    stopScreenSharing,
};

};
