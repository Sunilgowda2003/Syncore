
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import EmojiPicker from "emoji-picker-react";
import WorkspaceMenu from "../components/workspace/WorkspaceMenu";
import ManageMembersModal from "../components/workspace/ManageMembersModal";
import InviteMembersModal from "../components/workspace/InviteMembersModal";
import EditWorkspaceModal from "../components/workspace/EditWorkspaceModal";
import ConfirmDialog from "../components/workspace/ConfirmDialog";
import {getPrivacySettings,updatePrivacySettings,} from "../services/privacyService";
import {
  getNotifications,
  getUnreadCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
} from "../services/notificationService";

import {
  MessageCircle,
  Users,
  Copy,
  ShieldCheck,
  Settings,
  Forward,
  Search,
  Plus,
  MoreHorizontal,
  Phone,
  Video,
  Info,
  Paperclip,
  Download,
  Trash2,
  Mic,
  MicOff,
  Smile,
  Send,
  Image,
  Moon,
  LogOut,
  X,
  Check,
  CheckCheck,
  ArrowLeft,
  CornerUpLeft,
  Bookmark,
  Volume2,
  VolumeX,
  VideoOff,
  MonitorUp,
  RefreshCw,
} from "lucide-react";
import "../components/workspace/InviteMembersModal.css";

import api from "../services/api";
import MessageLinkPreview from "../components/MessageLinkPreview";
import PdfThumbnail from "../components/PdfThumbnail";
import MessageTextWithLinks from "../components/MessageTextWithLinks";
import {
  editMessage as editMessageApi,
  deleteMessage as deleteMessageApi,
} from "../services/messageService";
import authService from "../services/authService";
import { createWebSocketClient } from "../services/websocketService";
import { createCallService } from "../services/callService";
import "../styles/Chat.css";

const avatarColors = ["purple", "pink", "blue", "orange", "green"];

const reactionEmojis = ["❤️", "👍", "😂", "😮", "😢", "🙏"];

const getInitials = (name = "U") =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

const formatTime = (dateValue) => {
  if (!dateValue) return "";

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatMessageDate = (dateValue) => {
    if (!dateValue) return "";

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) return "";

    const today = new Date();

    if (date.toDateString() === today.toDateString()) {
        return "TODAY";
    }

    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);

    if (date.toDateString() === yesterday.toDateString()) {
        return "YESTERDAY";
    }

    return date.toLocaleDateString([], {
        day: "numeric",
        month: "long",
        year: "numeric",
    }).toUpperCase();
};

const formatLastSeen = (dateValue) => {
  if (!dateValue) return "Last seen unavailable";

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return "Last seen unavailable";
  }

  const now = new Date();
  const diffMs = Math.max(0, now.getTime() - date.getTime());
  const diffMinutes = Math.floor(diffMs / 60000);

  if (diffMinutes < 1) return "Last seen just now";

  if (diffMinutes < 60) {
    return `Last seen ${diffMinutes} minute${
      diffMinutes === 1 ? "" : "s"
    } ago`;
  }

  const isToday = date.toDateString() === now.toDateString();

  if (isToday) {
    const hours = Math.floor(diffMinutes / 60);

    return `Last seen ${hours} hour${hours === 1 ? "" : "s"} ago`;
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);

  if (date.toDateString() === yesterday.toDateString()) {
    return "Last seen yesterday";
  }

  return `Last seen ${date.toLocaleDateString([], {
    day: "numeric",
    month: "short",
    year: "numeric",
  })}`;
};

const mapMessage = (item, currentUserId) => ({
  id: item.id,
  text: item.content,
  time: formatTime(item.createdAt),
  createdAt: item.createdAt,
  sent: Number(item.senderId) === Number(currentUserId),
  senderId: item.senderId,
  senderUsername: item.senderUsername,
  edited: item.edited,
  deleted: item.deleted,
  deliveryStatus: "sent",
  reactions: item.reactions || [],
  replyToMessageId: item.replyToMessageId || null,
  replyToContent: item.replyToContent || null,
  replyToSenderId: item.replyToSenderId || null,
  replyToSenderUsername: item.replyToSenderUsername || null,
  attachments: item.attachments || [],
   // Forwarded message details
  forwarded: item.forwarded || false,
  forwardedFromMessageId: item.forwardedFromMessageId || null,
  forwardedFromUsername: item.forwardedFromUsername || null,

  // Pinned message details
  pinned: Boolean(item.pinned),
});

function Avatar({ person, size = "normal" }) {
  const avatar = person?.avatar || getInitials(person?.name || "User");
  const color = person?.color || "purple";

  return (
    <div className={`chat-avatar avatar-${color} avatar-${size}`}>
      {person?.profileImage ? (
        <img
          src={person.profileImage}
          alt={person.name || "Profile"}
        />
      ) : (
        avatar
      )}

      {person?.online && <span className="avatar-online" />}
    </div>
  );
}

// Displays images and downloadable files inside chat messages.
function MessageAttachmentPreview({
  attachment,
  conversationImages = [],
}) {
  const [fileUrl, setFileUrl] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [activePreviewIndex, setActivePreviewIndex] = useState(-1);
const [previewUrl, setPreviewUrl] = useState("");
const [previewLoading, setPreviewLoading] = useState(false);
const currentImageIndex = conversationImages.findIndex(
  (image) => Number(image.id) === Number(attachment.id)
);

useEffect(() => {
  if (!isPreviewOpen || activePreviewIndex < 0) {
    return;
  }

  const selectedImage = conversationImages[activePreviewIndex];

  if (!selectedImage) {
    return;
  }

  let objectUrl = null;
  let cancelled = false;

  const loadPreviewImage = async () => {
    try {
      setPreviewLoading(true);
      setPreviewUrl("");

      if (Number(selectedImage.id) === Number(attachment.id)) {
        if (!cancelled) {
          setPreviewUrl(fileUrl);
        }
        return;
      }

      const response = await api.get(
        selectedImage.downloadUrl.replace(/^\/api/, ""),
        { responseType: "blob" }
      );

      objectUrl = URL.createObjectURL(response.data);

      if (!cancelled) {
        setPreviewUrl(objectUrl);
      }
    } catch (error) {
      console.error("Preview image loading failed:", error);
    } finally {
      if (!cancelled) {
        setPreviewLoading(false);
      }
    }
  };

  loadPreviewImage();

  return () => {
    cancelled = true;

    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  };
}, [
  isPreviewOpen,
  activePreviewIndex,
  conversationImages,
  attachment.id,
  fileUrl,
]);

useEffect(() => {
  if (!isPreviewOpen) return;

  const handleKeyDown = (event) => {
    if (event.key === "ArrowLeft") {
      setActivePreviewIndex((prev) => Math.max(0, prev - 1));
    }

    if (event.key === "ArrowRight") {
      setActivePreviewIndex((prev) =>
        Math.min(conversationImages.length - 1, prev + 1)
      );
    }

    if (event.key === "Escape") {
      setIsPreviewOpen(false);
    }
  };

  window.addEventListener("keydown", handleKeyDown);

  return () => {
    window.removeEventListener("keydown", handleKeyDown);
  };
}, [isPreviewOpen, conversationImages.length]);

  useEffect(() => {
    let objectUrl = null;
    let cancelled = false;

    const loadAttachment = async () => {
      try {
        setIsLoading(true);
        setLoadError(false);

        const response = await api.get(
          attachment.downloadUrl.replace(/^\/api/, ""),
          { responseType: "blob" }
        );

        objectUrl = URL.createObjectURL(response.data);

        if (!cancelled) {
          setFileUrl(objectUrl);
        }
      } catch (error) {
        console.error("Attachment download failed:", error);

        if (!cancelled) {
          setLoadError(true);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    loadAttachment();

    return () => {
      cancelled = true;

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [attachment.id, attachment.downloadUrl]);

  if (isLoading) {
    return <p>Loading attachment...</p>;
  }

  if (loadError || !fileUrl) {
    return <p>Unable to load attachment.</p>;
  }


if (attachment.contentType?.startsWith("image/")) {
  return (
    <>
      <div className="message-attachment-preview">
        <img
          src={fileUrl}
          alt={attachment.originalFilename}
          className="message-attachment-image"
          onClick={() => {
  setActivePreviewIndex(
    currentImageIndex >= 0 ? currentImageIndex : 0
  );
  setIsPreviewOpen(true);
}}
        />

        <span>{attachment.originalFilename}</span>
      </div>

      {isPreviewOpen && (
        <div
          className="image-lightbox"
          onClick={() => setIsPreviewOpen(false)}
        >
          <button
            type="button"
            className="image-lightbox-close"
            onClick={() => setIsPreviewOpen(false)}
          >
            ×
          </button>

<a
  href={previewUrl || fileUrl}
  download={
    conversationImages[activePreviewIndex]?.originalFilename ||
    attachment.originalFilename
  }
  className="image-lightbox-download"
  onClick={(event) => event.stopPropagation()}
  title="Download current image"
>
  ⬇ Download
</a>


          <div
  className="image-lightbox-viewer"
  onClick={(event) => event.stopPropagation()}
>
  {conversationImages.length > 1 && (
    <button
      type="button"
      className="image-lightbox-nav image-lightbox-prev"
      disabled={activePreviewIndex === 0}
      onClick={() =>
        setActivePreviewIndex((prev) => Math.max(0, prev - 1))
      }
    >
      &#10094;
    </button>
  )}

  {previewLoading ? (
    <p className="image-lightbox-loading">Loading image...</p>
  ) : (
    <img
      src={previewUrl}
      alt={conversationImages[activePreviewIndex]?.originalFilename || attachment.originalFilename}
      className="image-lightbox-full"
    />
  )}

  {conversationImages.length > 1 && (
    <button
      type="button"
      className="image-lightbox-nav image-lightbox-next"
      disabled={activePreviewIndex === conversationImages.length - 1}
      onClick={() =>
        setActivePreviewIndex((prev) =>
          Math.min(conversationImages.length - 1, prev + 1)
        )
      }
    >
      &#10095;
    </button>
  )}
</div>

{conversationImages.length > 1 && (
  <span className="image-lightbox-counter">
    {activePreviewIndex + 1} / {conversationImages.length}
  </span>
)}

          <span className="image-lightbox-filename">
            {attachment.originalFilename}
          </span>
        </div>
      )}
    </>
  );
}


if (attachment.contentType?.startsWith("video/")) {
  return (
    <div className="message-video-preview">
      <video
        src={fileUrl}
        controls
        preload="metadata"
        className="message-video-player"
      >
        Your browser does not support video playback.
      </video>

      <div className="message-video-meta">
        <span>{attachment.originalFilename}</span>

        <a
          href={fileUrl}
          download={attachment.originalFilename}
        >
          ⬇ Download
        </a>
      </div>
    </div>
  );
}

// Voice message playback
if (attachment.contentType?.startsWith("audio/")) {
  return (
    <div className="message-audio-preview">
      <audio
        src={fileUrl}
        controls
        preload="metadata"
        className="message-audio-player"
      />
      <span>{attachment.originalFilename}</span>
    </div>
  );
}

if (attachment.contentType === "application/pdf") {
  return (
    <div className="message-pdf-card">

      <a
        href={fileUrl}
        target="_blank"
        rel="noreferrer"
        className="message-pdf-preview"
        title="Open PDF"
      >
        <PdfThumbnail
          fileUrl={fileUrl}
          filename={attachment.originalFilename}
        />
      </a>

      <div className="message-pdf-details">
        <div className="message-pdf-icon">
          PDF
        </div>

        <div className="message-pdf-info">
          <strong title={attachment.originalFilename}>
            {attachment.originalFilename}
          </strong>
          <span>PDF document</span>
        </div>
      </div>

      <div className="message-pdf-actions">
        <a
          href={fileUrl}
          target="_blank"
          rel="noreferrer"
        >
          View
        </a>

        <a
          href={fileUrl}
          download={attachment.originalFilename}
        >
          Save as...
        </a>
      </div>

    </div>
  );
}

return (
  <a
    href={fileUrl}
    download={attachment.originalFilename}
    className="message-attachment-file"
  >
    📎 {attachment.originalFilename}
  </a>
);

}

function Chat() {
  const navigate = useNavigate();

  const socketRef = useRef(null);
  const callServiceRef = useRef(null);
  const activeCallRef = useRef(null);
  const [callStatus, setCallStatus] = useState("IDLE");
  const [incomingCall, setIncomingCall] = useState(null);
  const [isMicrophoneEnabled, setIsMicrophoneEnabled] = useState(true);
  const [isSpeakerEnabled, setIsSpeakerEnabled] = useState(true);
  const [isCameraEnabled, setIsCameraEnabled] = useState(true);
  const [isSwitchingCamera, setIsSwitchingCamera] = useState(false);
  const [cameraPreviewKey, setCameraPreviewKey] = useState(0);
  const [isRemoteCameraEnabled, setIsRemoteCameraEnabled] = useState(true);
  const [isPictureInPicture, setIsPictureInPicture] = useState(false);

  const toggleCamera = () => {
    const enabled = callServiceRef.current?.toggleCamera();

    if (enabled !== null && enabled !== undefined) {
        setIsCameraEnabled(enabled);

        const callDetails = activeCallRef.current;

        if (callDetails?.callType === "VIDEO") {
            socketRef.current?.sendCallSignal({
                ...callDetails,
                type: "CAMERA_STATE",
                cameraEnabled: enabled
            });
        }
    }
};

const toggleScreenSharing = async () => {
    try {
        const callDetails = activeCallRef.current;

        if (isScreenSharing) {
            await callServiceRef.current?.stopScreenSharing();

            socketRef.current?.sendCallSignal({
                ...callDetails,
                type: "SCREEN_SHARE_STATE",
                screenSharing: false
            });
        } else {
            await callServiceRef.current?.startScreenSharing();

            socketRef.current?.sendCallSignal({
                ...callDetails,
                type: "SCREEN_SHARE_STATE",
                screenSharing: true
            });
        }
    } catch (error) {
        console.error("Screen sharing error:", error);
        alert(error.message || "Unable to start screen sharing");
    }
};
const switchCamera = async () => {
    if (isSwitchingCamera || !activeCallRef.current) {
        return;
    }

    setIsSwitchingCamera(true);

    try {
        const success =
            await callServiceRef.current?.switchCamera();

            if (success) {
    setCameraPreviewKey((previous) => previous + 1);
}

        if (!success) {
          console.error("Unable to switch camera.");
        }
    } catch (error) {
        console.error("Camera switching failed:", error);
    } finally {
        setIsSwitchingCamera(false);
    }
};
  const remoteAudioRef = useRef(null);
  const remoteScreenVideoRef = useRef(null);
  const mainCallVideoRef = useRef(null);
  const localCameraVideoRef = useRef(null);
  const remoteCameraVideoRef = useRef(null);

  const toggleSpeaker = () => {
    setIsSpeakerEnabled((previous) => !previous);
};

  const toggleMicrophone = () => {
    const enabled = callServiceRef.current?.toggleMicrophone();

    if (enabled !== null && enabled !== undefined) {
        setIsMicrophoneEnabled(enabled);
    }
};
  const [incomingCallerImageUrl, setIncomingCallerImageUrl] = useState("");
  const [localCallStream, setLocalCallStream] = useState(null);
  const [localCameraStream, setLocalCameraStream] = useState(null);
  const [remoteCallStream, setRemoteCallStream] = useState(null);
  const [remoteCameraStream, setRemoteCameraStream] = useState(null);
  const [remoteScreenStream, setRemoteScreenStream] = useState(null);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isRemoteScreenSharing, setIsRemoteScreenSharing] = useState(false);

  useEffect(() => {
    if (!incomingCall?.senderUserId || !incomingCall?.senderProfileImage) {
        setIncomingCallerImageUrl("");
        return;
    }

    let active = true;
    let objectUrl = "";

    const loadIncomingCallerImage = async () => {
        try {
            const response = await api.get(
                `/users/${incomingCall.senderUserId}/profile-image`,
                { responseType: "blob" }
            );

            objectUrl = URL.createObjectURL(response.data);

            if (active) {
                setIncomingCallerImageUrl(objectUrl);
            }
        } catch (error) {
            console.error("Incoming caller image loading failed:", error);

            if (active) {
                setIncomingCallerImageUrl("");
            }
        }
    };

    loadIncomingCallerImage();

    return () => {
        active = false;

        if (objectUrl) {
            URL.revokeObjectURL(objectUrl);
        }
    };
}, [incomingCall?.senderUserId, incomingCall?.senderProfileImage]);

  useEffect(() => {
    callServiceRef.current = createCallService({
        sendCallSignal: (signal) => {
            socketRef.current?.sendCallSignal(signal);
        },

        onRemoteStream: (stream) => {
            setRemoteCallStream(stream);
        },
        onRemoteCameraStream: (stream) => {
    setRemoteCameraStream(stream);
},

onRemoteScreenStream: (stream) => {
    setRemoteScreenStream(stream);
},

        onCallEnded: () => {
            activeCallRef.current = null;
            setCallStatus("IDLE");
            setIncomingCall(null);
            setLocalCallStream(null);
            setRemoteCallStream(null);
            setLocalCameraStream(null);
            setRemoteCameraStream(null);
            setRemoteScreenStream(null);
        },

        onIceConnectionStateChange: (state) => {
    console.log("Call ICE connection state:", state);

    if (state === "connected" || state === "completed") {
        setCallStatus("CONNECTED");
    } else if (state === "connecting") {
        setCallStatus("CONNECTING");
    } else if (state === "disconnected") {
    setCallStatus("CONNECTING");
} else if (state === "failed" || state === "closed") {
    setCallStatus("IDLE");
}
},
onScreenSharingChange: (isSharing, stream) => {
    setIsScreenSharing(isSharing);
    setLocalCallStream(stream);
}
    });

    return () => {
        callServiceRef.current?.endCall();
        callServiceRef.current = null;
    };
}, []);


// ADD THE NEW useEffect HERE
useEffect(() => {
    const video = remoteScreenVideoRef.current;

    if (video && remoteScreenStream) {
        video.srcObject = remoteScreenStream;

        video.play().catch((error) => {
            console.error("Remote screen playback failed:", error);
        });
    }

    return () => {
        if (video) {
            video.srcObject = null;
        }
    };
}, [remoteScreenStream, callStatus]);


useEffect(() => {
    const video = mainCallVideoRef.current;

    if (!video) return;

    // Select which video should appear in the main call area.
    const selectedVideoTracks = isScreenSharing
    ? localCallStream?.getVideoTracks() ?? []
    : isRemoteScreenSharing
        ? remoteScreenStream?.getVideoTracks() ?? []
        : remoteCameraStream?.getVideoTracks() ?? [];

    // Always preserve incoming microphone audio.
    const remoteAudioTracks =
        remoteCallStream?.getAudioTracks() ?? [];

    // Combine the selected video with remote microphone audio.
    const tracks = [
        ...selectedVideoTracks,
        ...remoteAudioTracks
    ];

    const mainStream = tracks.length > 0
        ? new MediaStream(tracks)
        : null;

    video.srcObject = mainStream;

    if (mainStream) {
        video.play().catch((error) => {
            console.error("Main call video playback failed:", error);
        });
    }

    return () => {
        video.srcObject = null;
    };
}, [
    isScreenSharing,
    isRemoteScreenSharing,
    localCallStream,
    remoteScreenStream,
    remoteCallStream,
    remoteCameraStream
]);

// Track browser Picture-in-Picture mode.
useEffect(() => {
    const video = mainCallVideoRef.current;

    if (!video) return;

    const handlePiPEnter = () => {
        setIsPictureInPicture(true);
    };

    const handlePiPLeave = () => {
        setIsPictureInPicture(false);
    };

    video.addEventListener(
        "enterpictureinpicture",
        handlePiPEnter
    );

    video.addEventListener(
        "leavepictureinpicture",
        handlePiPLeave
    );

    setIsPictureInPicture(
        document.pictureInPictureElement === video
    );

    return () => {
        video.removeEventListener(
            "enterpictureinpicture",
            handlePiPEnter
        );

        video.removeEventListener(
            "leavepictureinpicture",
            handlePiPLeave
        );
    };
}, [callStatus]);

useEffect(() => {
    const video = localCameraVideoRef.current;

    if (!video) return;

    if (video.srcObject !== localCameraStream) {
        video.srcObject = localCameraStream || null;
    }

    if (localCameraStream) {
        video.play().catch((error) => {
            console.error("Local camera preview playback failed:", error);
        });
    }

    return () => {
        video.srcObject = null;
    };
}, [localCameraStream, cameraPreviewKey, callStatus]);


  const selectedIdRef = useRef(null);
  const messageInputRef = useRef(null);
  const fileInputRef = useRef(null);
  const imageInputRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const typingStopTimeoutRef = useRef(null);
  const typingTimeoutsRef = useRef({});
  const isTypingRef = useRef(false);
  const deliveredMessageIdsRef = useRef(new Set());
  const messageRefs = useRef({});
  const messagesContainerRef = useRef(null);
const isNearBottomRef = useRef(true);
const previousSelectedIdRef = useRef(null);
  const moreOptionsButtonRef = useRef(null);
  const moreOptionsMenuRef = useRef(null);

  const [conversations, setConversations] = useState([]);
  const [conversationRefreshKey, setConversationRefreshKey] = useState(0);
  const [conversationAvatarUrls, setConversationAvatarUrls] = useState({});
  const [selectedId, setSelectedId] = useState(
  () => localStorage.getItem("connectnow_selected_conversation")
);
// SAVE SELECTED CONVERSATION
useEffect(() => {
  if (selectedId !== null && selectedId !== undefined) {
    localStorage.setItem(
      "connectnow_selected_conversation",
      String(selectedId)
    );
  }
}, [selectedId]);
  const [currentUser, setCurrentUser] = useState(null);
  const [showProfile, setShowProfile] = useState(false);
  // Profile editing state
const [isEditingProfile, setIsEditingProfile] = useState(false);
const [editUsername, setEditUsername] = useState("");
const [editProfileImage, setEditProfileImage] = useState("");
const [isSavingProfile, setIsSavingProfile] = useState(false);
const [isRemovingProfileImage, setIsRemovingProfileImage] = useState(false);
const [profileError, setProfileError] = useState("");
const [selectedProfileFile, setSelectedProfileFile] = useState(null);
const [profileImagePreview, setProfileImagePreview] = useState("");
const [isUploadingProfileImage, setIsUploadingProfileImage] = useState(false);
const [profileImageUrl, setProfileImageUrl] = useState("");
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [showScrollToLatest, setShowScrollToLatest] = useState(false);
  const [newMessagesCount, setNewMessagesCount] = useState(0);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  // Message search state
const [messageSearch, setMessageSearch] = useState("");
const [messageSearchResults, setMessageSearchResults] = useState([]);
const [isSearchingMessages, setIsSearchingMessages] = useState(false);
const [messageSearchError, setMessageSearchError] = useState("");
const [showMessageSearch, setShowMessageSearch] = useState(false);
// Message history filter
const [historyFilter, setHistoryFilter] = useState("all");

  // Attachment state
const [selectedFile, setSelectedFile] = useState(null);
const [isUploadingFile, setIsUploadingFile] = useState(false);
const [attachmentError, setAttachmentError] = useState("");

// Voice recording state
const [isRecording, setIsRecording] = useState(false);
const [recordingDuration, setRecordingDuration] = useState(0);
const [recordedAudio, setRecordedAudio] = useState(null);
const [recordedAudioUrl, setRecordedAudioUrl] = useState("");

  // Message editing and deletion state
  const [editingMessageId, setEditingMessageId] = useState(null);
  const [editingContent, setEditingContent] = useState("");
  const [messageActionError, setMessageActionError] = useState("");
  const [isSavingMessage, setIsSavingMessage] = useState(false);
  const [deletingMessageId, setDeletingMessageId] = useState(null);
  const [copiedMessageId, setCopiedMessageId] = useState(null);

  const [replyingTo, setReplyingTo] = useState(null);
  const [activeNav, setActiveNav] = useState("messages");
  const [activeSettingsSection, setActiveSettingsSection] =
  useState("account");
  // Notification state
const [notifications, setNotifications] = useState([]);
const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
const [notificationsLoading, setNotificationsLoading] = useState(false);
// Chat preferences
const [chatSettings, setChatSettings] = useState(() => {
  const saved = localStorage.getItem("syncora-chat-settings");

  return saved
    ? JSON.parse(saved)
    : {
        showTimestamps: true,
        compactMode: false,
        linkPreviews: true,
      };
});
  const [selectedTheme, setSelectedTheme] = useState(() => {
  return (
    localStorage.getItem("syncora-theme") ||
    document.documentElement.getAttribute("data-theme") ||
    "light"
  );
});


const [privacySettings, setPrivacySettings] = useState(() => {
  const saved = localStorage.getItem("syncora-privacy");

  return saved
    ? JSON.parse(saved)
    : {
        profileVisibility: "everyone",
        showOnlineStatus: true,
        showLastSeen: true,
        readReceipts: true,
      };
});

useEffect(() => {
  if (!currentUser?.id) return;

  const loadPrivacySettings = async () => {
    try {
      const settings = await getPrivacySettings();

      setPrivacySettings(settings);

      localStorage.setItem(
        "syncora-privacy",
        JSON.stringify(settings)
      );
    } catch (error) {
      console.error(
        "Failed to load privacy settings:",
        error
      );
    }
  };

  loadPrivacySettings();
}, [currentUser?.id]);

const updatePrivacySetting = async (key, value) => {
  const updated = {
    ...privacySettings,
    [key]: value,
  };

  try {
    const savedSettings = await updatePrivacySettings(updated);

    setPrivacySettings(savedSettings);

    localStorage.setItem(
      "syncora-privacy",
      JSON.stringify(savedSettings)
    );

  } catch (error) {
    console.error(
      "Failed to update privacy settings:",
      error
    );

    alert("Failed to save privacy settings. Please try again.");
  }
};

// Update chat preferences
const updateChatSetting = (key, value) => {
  setChatSettings((previous) => {
    const updated = {
      ...previous,
      [key]: value,
    };

    localStorage.setItem(
      "syncora-chat-settings",
      JSON.stringify(updated)
    );

    return updated;
  });
};

// Load notifications
const loadNotifications = async () => {
  setNotificationsLoading(true);

  try {
    const [notificationData, unreadCount] = await Promise.all([
      getNotifications(),
      getUnreadCount(),
    ]);

    setNotifications(notificationData);
    setUnreadNotificationCount(unreadCount);
  } catch (error) {
    console.error("Failed to load notifications:", error);
  } finally {
    setNotificationsLoading(false);
  }
};

useEffect(() => {
  if (!currentUser?.id) return;

  loadNotifications();
}, [currentUser?.id]);

// Mark a notification as read
const handleMarkNotificationAsRead = async (notificationId) => {
  try {
    await markNotificationAsRead(notificationId);
    await loadNotifications();
  } catch (error) {
    console.error("Failed to mark notification as read:", error);
  }
};

// Mark all notifications as read
const handleMarkAllNotificationsAsRead = async () => {
  try {
    await markAllNotificationsAsRead();
    await loadNotifications();
  } catch (error) {
    console.error("Failed to mark all notifications as read:", error);
  }
};

// Delete a notification
const handleDeleteNotification = async (notificationId) => {
  try {
    await deleteNotification(notificationId);
    await loadNotifications();
  } catch (error) {
    console.error("Failed to delete notification:", error);
  }
};

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [showMoreOptions, setShowMoreOptions] = useState(false)

useEffect(() => {
  if (!showMoreOptions) return;

  const handleClickOutside = (event) => {
    const clickedInsideMenu =
      moreOptionsMenuRef.current?.contains(event.target);

    const clickedButton =
      moreOptionsButtonRef.current?.contains(event.target);

    if (!clickedInsideMenu && !clickedButton) {
      setShowMoreOptions(false);
    }
  };

  document.addEventListener("mousedown", handleClickOutside);
  document.addEventListener("touchstart", handleClickOutside);

  return () => {
    document.removeEventListener("mousedown", handleClickOutside);
    document.removeEventListener("touchstart", handleClickOutside);
  };
}, [showMoreOptions]);
  const [showClearConversationConfirm, setShowClearConversationConfirm] =
  useState(false);

const [isClearingConversation, setIsClearingConversation] =
  useState(false);
  // Group management state
const [groupMembers, setGroupMembers] = useState([]);
const [showManageMembersModal, setShowManageMembersModal] = useState(false);
// CREATE GROUP
const [showCreateGroupModal, setShowCreateGroupModal] = useState(false);
const [newGroupName, setNewGroupName] = useState("");
const [newGroupDescription, setNewGroupDescription] = useState("");
const [createGroupUsers, setCreateGroupUsers] = useState([]);
const [selectedCreateGroupUsers, setSelectedCreateGroupUsers] = useState([]);
const [isLoadingCreateGroupUsers, setIsLoadingCreateGroupUsers] = useState(false);
const [isCreatingGroup, setIsCreatingGroup] = useState(false);
const [createGroupError, setCreateGroupError] = useState("");
const [availableUsers, setAvailableUsers] = useState([]);
const [isLoadingUsers, setIsLoadingUsers] = useState(false);
const [contacts, setContacts] = useState([]);
const [onlineMemberImages, setOnlineMemberImages] = useState({});

// Load profile pictures for online members.
useEffect(() => {
  let active = true;
  const objectUrls = {};

  const loadOnlineMemberImages = async () => {
    const onlineMembers = contacts.filter(
      (contact) => contact.online && contact.profileImage
    );

    const imageEntries = await Promise.all(
      onlineMembers.map(async (member) => {
        try {
          const response = await api.get(
            `/users/${member.id}/profile-image`,
            { responseType: "blob" }
          );

          const imageUrl = URL.createObjectURL(response.data);
          objectUrls[member.id] = imageUrl;

          return [member.id, imageUrl];
        } catch (error) {
          console.error(
            `Failed to load profile image for ${member.username}:`,
            error
          );

          return [member.id, ""];
        }
      })
    );

    if (active) {
      setOnlineMemberImages(Object.fromEntries(imageEntries));
    }
  };

  loadOnlineMemberImages();

  return () => {
    active = false;

    Object.values(objectUrls).forEach((url) => {
      URL.revokeObjectURL(url);
    });
  };
}, [contacts]);

const [selectedContact, setSelectedContact] = useState(null);
const [contactSearch, setContactSearch] = useState("");
const [contactProfileImageUrl, setContactProfileImageUrl] = useState("");
const [selectedUserIds, setSelectedUserIds] = useState([]);
const [showAddMembers, setShowAddMembers] = useState(false);
const [showInviteMembersModal, setShowInviteMembersModal] = useState(false);
const [isSubmittingInvites, setIsSubmittingInvites] = useState(false);
// Message forwarding state
const [showForwardModal, setShowForwardModal] = useState(false);
const [messageToForward, setMessageToForward] = useState(null);
const [selectedForwardConversationId, setSelectedForwardConversationId] = useState("");
const [isForwarding, setIsForwarding] = useState(false);
const [forwardError, setForwardError] = useState("");
const [isLoadingGroupMembers, setIsLoadingGroupMembers] = useState(false);
const [groupActionError, setGroupActionError] = useState("");
const [groupActionSuccess, setGroupActionSuccess] = useState("");
const [showEditGroup, setShowEditGroup] = useState(false);
const [showRemovePhotoConfirm, setShowRemovePhotoConfirm] = useState(false);
const [memberToRemove, setMemberToRemove] = useState(null);
const [messageToDelete, setMessageToDelete] = useState(null);
const [showLeaveWorkspaceConfirm, setShowLeaveWorkspaceConfirm] = useState(false);
const [leaveWorkspaceError, setLeaveWorkspaceError] = useState("");
const [groupNameInput, setGroupNameInput] = useState("");
const [groupDescriptionInput, setGroupDescriptionInput] = useState("");
const [isUpdatingGroup, setIsUpdatingGroup] = useState(false);
const [isUpdatingGroupPhoto, setIsUpdatingGroupPhoto] = useState(false);
const groupPhotoInputRef = useRef(null);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [socketConnected, setSocketConnected] = useState(false);
  const [typingUsers, setTypingUsers] = useState([]);

  const [activeReactionMessageId, setActiveReactionMessageId] =
  useState(null);

const [starredMessageIds, setStarredMessageIds] = useState([]);
const [starActionLoadingId, setStarActionLoadingId] = useState(null);
const [starredMessages, setStarredMessages] = useState([]);

const loadStarredMessages = async () => {
  try {
    const response = await api.get("/starred-messages");

    const messages = response.data || [];

    setStarredMessages(messages);

    const starredIds = messages.map(
      (item) => Number(item.messageId)
    );

    setStarredMessageIds(starredIds);
  } catch (error) {
    console.error("Failed to load starred messages:", error);
  }
};

useEffect(() => {
  selectedIdRef.current = selectedId;
}, [selectedId]);

useEffect(() => {
  loadStarredMessages();
}, []);

  // Voice recording timer
useEffect(() => {
  if (!isRecording) return;

  const timer = setInterval(() => {
    setRecordingDuration((previous) => previous + 1);
  }, 1000);

  return () => clearInterval(timer);
}, [isRecording]);

useEffect(() => {
  if (!recordedAudio) {
    setRecordedAudioUrl("");
    return;
  }

  const url = URL.createObjectURL(recordedAudio);
  setRecordedAudioUrl(url);

  return () => URL.revokeObjectURL(url);
}, [recordedAudio]);

  useEffect(() => {
    return () => {
      if (typingStopTimeoutRef.current) {
        clearTimeout(typingStopTimeoutRef.current);
      }

      Object.values(typingTimeoutsRef.current).forEach(clearTimeout);
    };
  }, []);

  useEffect(() => {
    setTypingUsers([]);

    Object.values(typingTimeoutsRef.current).forEach(clearTimeout);
    typingTimeoutsRef.current = {};

    setActiveReactionMessageId(null);
    setEditingMessageId(null);
    setEditingContent("");
    setMessageActionError("");
    setDeletingMessageId(null);
  }, [selectedId]);

  const currentConversation = conversations.find(
    (conversation) => conversation.id === selectedId
  );

  const otherParticipant =
  currentConversation?.type === "DIRECT"
    ? currentConversation.participants?.find(
        (participant) =>
          Number(participant.userId) !== Number(currentUser?.id)
      )
    : null;

    const startCall = async (callType) => {
    if (!currentConversation || currentConversation.type !== "DIRECT") {
        alert("Voice and video calls are available only in direct conversations.");
        return;
    }

    if (!otherParticipant?.userId) {
        alert("Unable to identify the other participant.");
        return;
    }

    try {
        const callDetails = {
            conversationId: currentConversation.id,
            targetUserId: otherParticipant.userId,
            callType
        };

        activeCallRef.current = callDetails;

        const callService = callServiceRef.current;

        if (!callService) {
            throw new Error("Call service is not initialized.");
        }

        const stream = await callService.startLocalMedia(callType);
setLocalCallStream(stream);
setLocalCameraStream(stream);

callService.createPeerConnection();
await callService.addLocalTracks();
callService.setCallContext(callDetails);

        socketRef.current?.sendCallSignal({
            ...callDetails,
            type: "INVITE"
        });

        setCallStatus("CALLING");
    } catch (error) {
        console.error("Unable to start call:", error);
        alert(error.message || "Unable to start the call. Check your microphone or camera permissions.");
        callServiceRef.current?.endCall();
    }
};

const acceptIncomingCall = async () => {
    if (!incomingCall) return;

    try {
        const callDetails = {
            conversationId: incomingCall.conversationId,
            targetUserId: incomingCall.targetUserId,
            callType: incomingCall.callType
        };

        activeCallRef.current = callDetails;

        const callService = callServiceRef.current;

        if (!callService) {
            throw new Error("Call service is not initialized.");
        }

        const stream = await callService.startLocalMedia(callDetails.callType);
setLocalCallStream(stream);
setLocalCameraStream(stream);

callService.createPeerConnection();
await callService.addLocalTracks();
callService.setCallContext(callDetails);

        socketRef.current?.sendCallSignal({
            ...callDetails,
            type: "ACCEPT"
        });

        setIncomingCall(null);
        setCallStatus("CONNECTING");
    } catch (error) {
        console.error("Unable to accept incoming call:", error);
        alert(error.message || "Unable to access your microphone or camera.");
        callServiceRef.current?.endCall();
    }
};

const rejectIncomingCall = () => {
    if (!incomingCall) return;

    socketRef.current?.sendCallSignal({
        conversationId: incomingCall.conversationId,
        targetUserId: incomingCall.targetUserId,
        type: "REJECT",
        callType: incomingCall.callType
    });

    setIncomingCall(null);
    setCallStatus("IDLE");
};

const endActiveCall = () => {
    const callDetails = activeCallRef.current;

    if (callDetails) {
        socketRef.current?.sendCallSignal({
            conversationId: callDetails.conversationId,
            targetUserId: callDetails.targetUserId,
            type: "END",
            callType: callDetails.callType
        });
    }

    callServiceRef.current?.endCall();
    activeCallRef.current = null;

    setIncomingCall(null);
    setCallStatus("IDLE");
    setLocalCallStream(null);
    setRemoteCallStream(null);
};

  // Load members of the selected group
const loadGroupMembers = async (conversationId) => {
    if (!conversationId) return;

    try {
        setIsLoadingGroupMembers(true);
        setGroupActionError("");

        const response = await api.get(
            `/conversations/${conversationId}/members`
        );

        const members = response.data || [];
        setGroupMembers(members);
        return members;
    } catch (error) {
        console.error("Failed to load group members:", error);

        setGroupActionError(
            error.response?.data?.message ||
            "Unable to load group members."
        );
    } finally {
        setIsLoadingGroupMembers(false);
    }
};

// Update group name and description
const handleUpdateGroupDetails = async ({ name, description }) => {
    if (!currentConversation) return;

    try {
        setIsUpdatingGroup(true);
        setGroupActionError("");
        setGroupActionSuccess("");

        const response = await api.patch(
            `/conversations/${currentConversation.id}/details`,
            {
                name,
                description
            }
        );

        const updatedGroup = response.data;

        setConversations((previous) =>
            previous.map((conversation) =>
                Number(conversation.id) === Number(updatedGroup.id)
                    ? {
                        ...conversation,
                        name: updatedGroup.name,
                        description: updatedGroup.description || "",
                        createdById: updatedGroup.createdById
                    }
                    : conversation
            )
        );

        setGroupActionSuccess("Group details updated successfully!");
        setShowEditGroup(false);

    } catch (error) {
        console.error("Group update failed:", error);

        setGroupActionError(
            error.response?.data?.message ||
            error.response?.data?.detail ||
            "Unable to update group details."
        );
    } finally {
        setIsUpdatingGroup(false);
    }
};


const handleGroupPhotoChange = async (e) => {
  const file = e.target.files?.[0];

  if (!file || !currentConversation) return;

  const formData = new FormData();
  formData.append("file", file);

  try {
    setIsUpdatingGroupPhoto(true);
    setGroupActionError("");
    setGroupActionSuccess("");

    const response = await api.post(
  `/conversations/${currentConversation.id}/photo`,
  formData
);

    setConversations((previous) =>
      previous.map((conversation) =>
        Number(conversation.id) === Number(currentConversation.id)
          ? {
              ...conversation,
              groupImage: response.data.groupImage
            }
          : conversation
      )
    );

    setGroupActionSuccess("Group photo updated successfully!");
  } catch (error) {
    console.error("Group photo upload failed:", error);

    setGroupActionError(
      error.response?.data?.message ||
      error.response?.data ||
      "Unable to update group photo."
    );
  } finally {
    setIsUpdatingGroupPhoto(false);
    e.target.value = "";
  }
};

const handleRemoveGroupPhoto = async () => {
    if (!currentConversation) return false;

    try {
        setIsUpdatingGroupPhoto(true);
        setGroupActionError("");
        setGroupActionSuccess("");

        const response = await api.delete(
            `/conversations/${currentConversation.id}/photo`
        );

        setConversations((previous) =>
            previous.map((conversation) =>
                Number(conversation.id) === Number(currentConversation.id)
                    ? {
                        ...conversation,
                        groupImage: response.data.groupImage || null
                    }
                    : conversation
            )
        );

        setGroupActionSuccess("Group photo removed successfully!");
        return true;

    } catch (error) {
        console.error("Group photo removal failed:", error);

        setGroupActionError(
            error.response?.data?.message ||
            error.response?.data ||
            "Unable to remove group photo."
        );

        return false;

    } finally {
        setIsUpdatingGroupPhoto(false);
    }
};


// Remove a member from a group
const handleRemoveGroupMember = async (userId) => {
    if (!currentConversation || !userId) return false;

    try {
        setGroupActionError("");
        setGroupActionSuccess("");

        const response = await api.delete(
            `/conversations/${currentConversation.id}/members/${userId}`
        );

        setGroupMembers(response.data || []);

        setGroupActionSuccess("Member removed successfully!");

        return true;

    } catch (error) {
        console.error("Failed to remove group member:", error);

        setGroupActionError(
            error.response?.data?.message ||
            error.response?.data ||
            "Failed to remove group member."
        );

        return false;
    }
};

// Leave the current workspace/group
const handleLeaveWorkspace = async () => {
  if (!currentConversation) return;

    // Prevent the group creator from leaving directly.
  if (
  Number(currentConversation.createdById) ===
  Number(currentUser?.id)
) {
  setLeaveWorkspaceError(
    "As the group creator, you cannot leave this workspace. Transfer ownership to another member before leaving."
  );

  return;
}

  try {
    await api.delete(
      `/conversations/${currentConversation.id}/leave`
    );

    const remainingConversations = conversations.filter(
      (conversation) =>
        conversation.id !== currentConversation.id
    );

    setConversations(remainingConversations);
    setSelectedId(remainingConversations[0]?.id ?? null);

    setGroupMembers([]);
    setShowInfo(false);
    setShowManageMembersModal(false);
    setShowInviteMembersModal(false);

    setGroupActionSuccess("You left the group successfully!");
    setShowLeaveWorkspaceConfirm(false);

  } catch (error) {
    console.error("Failed to leave group:", error);

    setGroupActionError(
      error.response?.data?.message ||
      "Unable to leave this group."
    );
  }
};

// Promote a group member to admin
const handlePromoteGroupMember = async (userId) => {
    if (!currentConversation) return;

    try {
        setGroupActionError("");
        setGroupActionSuccess("");

        const response = await api.patch(
            `/conversations/${currentConversation.id}/members/${userId}/role`
        );

        setGroupMembers(response.data || []);

        setGroupActionSuccess("Member promoted to admin successfully!");

    } catch (error) {
        console.error("Failed to promote group member:", error);

        setGroupActionError(
            error.response?.data?.message ||
            error.response?.data ||
            "Unable to promote this member."
        );
    }
};

// Load users who can be added to the group
const loadAvailableUsers = async (members = groupMembers) => {
    try {
        setIsLoadingUsers(true);
        setGroupActionError("");

        const response = await api.get("/users");

        const existingMemberIds = members.map(
        (member) => Number(member.userId)
        );

        const filteredUsers = (response.data || []).filter(
            (user) =>
                !existingMemberIds.includes(Number(user.id))
        );

        setAvailableUsers(filteredUsers);

    } catch (error) {
        console.error("Failed to load available users:", error);

        setGroupActionError(
            error.response?.data?.message ||
            "Unable to load available users."
        );
    } finally {
        setIsLoadingUsers(false);
    }
};

const loadCreateGroupUsers = async () => {
  try {
    setIsLoadingCreateGroupUsers(true);
    setCreateGroupError("");

    const response = await api.get("/users");

    const users = (response.data || []).filter(
      (user) => Number(user.id) !== Number(currentUser?.id)
    );

    setCreateGroupUsers(users);
  } catch (error) {
    console.error("Failed to load users for group creation:", error);

    setCreateGroupError(
      error.response?.data?.message || "Failed to load users."
    );
  } finally {
    setIsLoadingCreateGroupUsers(false);
  }
};

const filteredContactUsers = contacts.filter((contact) => {
  const query = contactSearch.trim().toLowerCase();

  return (
    (contact.username || "").toLowerCase().includes(query) ||
    (contact.email || "").toLowerCase().includes(query)
  );
});

// Select a contact to view their profile.
const handleSelectContact = (contact) => {
  setSelectedContact(contact);
  setContactProfileImageUrl("");
};

// Load the selected contact's profile picture.
useEffect(() => {
  if (!selectedContact?.profileImage) {
    setContactProfileImageUrl("");
    return;
  }

  let imageUrl = "";

  const loadContactProfileImage = async () => {
    try {
      const response = await api.get(
        `/users/${selectedContact.id}/profile-image`,
        { responseType: "blob" }
      );

      imageUrl = URL.createObjectURL(response.data);
      setContactProfileImageUrl(imageUrl);
    } catch (error) {
      console.error("Failed to load contact profile image:", error);
      setContactProfileImageUrl("");
    }
  };

  loadContactProfileImage();

  return () => {
    if (imageUrl) {
      URL.revokeObjectURL(imageUrl);
    }
  };
}, [selectedContact]);

// Select or deselect a user for group addition
const handleSelectGroupUser = (userId) => {
    setSelectedUserIds((previous) =>
        previous.includes(userId)
            ? previous.filter((id) => id !== userId)
            : [...previous, userId]
    );
};

const handleSelectCreateGroupUser = (userId) => {
  setSelectedCreateGroupUsers((previous) =>
    previous.includes(userId)
      ? previous.filter((id) => id !== userId)
      : [...previous, userId]
  );
};

const handleCreateGroup = async () => {
  if (!newGroupName.trim()) {
    setCreateGroupError("Please enter a group name.");
    return;
  }

  if (selectedCreateGroupUsers.length < 2) {
    setCreateGroupError("Please select at least 2 members.");
    return;
  }

  try {
    setIsCreatingGroup(true);
    setCreateGroupError("");

    const response = await api.post("/conversations", {
      name: newGroupName.trim(),
      type: "GROUP",
      participantIds: selectedCreateGroupUsers,
    });

    const createdGroup = response.data;

    // Save group description if provided.
if (newGroupDescription.trim() && createdGroup?.id) {
  await api.patch(`/conversations/${createdGroup.id}/details`, {
    name: newGroupName.trim(),
    description: newGroupDescription.trim(),
  });
}

    setShowCreateGroupModal(false);
    setNewGroupName("");
    setNewGroupDescription("");
    setSelectedCreateGroupUsers([]);
    setCreateGroupUsers([]);

// Refresh conversations and select the newly created group.
if (createdGroup?.id) {
  setSelectedId(createdGroup.id);
}

setConversationRefreshKey((previous) => previous + 1);
  } catch (error) {
    console.error("Failed to create group:", error);

    setCreateGroupError(
      error.response?.data?.message || "Failed to create group."
    );
  } finally {
    setIsCreatingGroup(false);
  }
};


// Add selected users to the current group
const handleAddGroupMembers = async (userIds) => {
    if (!currentConversation || !userIds?.length) {
        setGroupActionError("Please select at least one user.");
        return false;
    }

    try {
        setGroupActionError("");
        setGroupActionSuccess("");

        await api.post(
            `/conversations/${currentConversation.id}/members`,
            { userIds }
        );

        setGroupActionSuccess("Members added successfully!");
        return true;

    } catch (error) {
        console.error("Failed to add group members:", error);

        setGroupActionError(
            error.response?.data?.message ||
            error.response?.data ||
            "Unable to add members to this group."
        );

        return false;
    }
};


// Submit selected users to the group
const handleSubmitAddGroupMembers = async () => {
    if (selectedUserIds.length === 0) {
        setGroupActionError("Please select at least one user.");
        return;
    }

    const success = await handleAddGroupMembers(selectedUserIds);

    if (!success) return;

    setSelectedUserIds([]);
    setShowAddMembers(false);

    const updatedMembers = await loadGroupMembers(currentConversation.id);
    await loadAvailableUsers(updatedMembers ?? groupMembers);
};

const handleSubmitInviteMembers = async () => {
  if (!currentConversation || selectedUserIds.length === 0) {
    setGroupActionError("Please select at least one user.");
    return;
  }

  try {
    setIsSubmittingInvites(true);
    setGroupActionError("");
    setGroupActionSuccess("");

    const success = await handleAddGroupMembers(selectedUserIds);

    if (!success) return;

    setSelectedUserIds([]);

    const updatedMembers = await loadGroupMembers(
      currentConversation.id
    );

    await loadAvailableUsers(updatedMembers ?? groupMembers);

    setShowInviteMembersModal(false);
  } finally {
    setIsSubmittingInvites(false);
  }
};

// Automatically load members when selecting a group
useEffect(() => {
    if (currentConversation?.type === "GROUP") {
        loadGroupMembers(currentConversation.id);
    } else {
        setGroupMembers([]);
    }
}, [selectedId, currentConversation?.type]);

  // Filter conversation history by message type
const filteredHistoryMessages = useMemo(() => {
  const messages = currentConversation?.messages || [];

  switch (historyFilter) {
    case "media":
      return messages.filter((msg) =>
        (msg.attachments || []).some(
          (attachment) =>
            attachment.contentType?.startsWith("image/") ||
            attachment.contentType?.startsWith("video/")
        )
      );

    case "files":
      return messages.filter((msg) =>
        (msg.attachments || []).some(
          (attachment) =>
            !attachment.contentType?.startsWith("image/") &&
            !attachment.contentType?.startsWith("video/") &&
            !attachment.contentType?.startsWith("audio/")
        )
      );

    case "voice":
      return messages.filter((msg) =>
        (msg.attachments || []).some((attachment) =>
          attachment.contentType?.startsWith("audio/")
        )
      );

    case "links":
      return messages.filter((msg) =>
        /https?:\/\/\S+/i.test(msg.text || "")
      );

    default:
      return messages;
  }
}, [currentConversation?.messages, historyFilter]);

// Automatically open conversations at the latest message.
useEffect(() => {
  if (!currentConversation) return;

  const conversationChanged =
    previousSelectedIdRef.current !== selectedId;

  previousSelectedIdRef.current = selectedId;
  if (conversationChanged) {
  setNewMessagesCount(0);
}

  // Always scroll to the bottom when opening a different conversation.
  // For new messages, scroll only if the user was already near the bottom.
  if (!conversationChanged && !isNearBottomRef.current) {
    return;
  }

  let secondFrame;

  const firstFrame = requestAnimationFrame(() => {
    secondFrame = requestAnimationFrame(() => {
      const container = messagesContainerRef.current;

      if (container) {
        container.scrollTop = container.scrollHeight;
        isNearBottomRef.current = true;
        setShowScrollToLatest(false);
      }
    });
  });

  return () => {
    cancelAnimationFrame(firstFrame);

    if (secondFrame) {
      cancelAnimationFrame(secondFrame);
    }
  };
}, [selectedId, filteredHistoryMessages.length]);

  // Search messages in the selected conversation
const handleMessageSearch = async (e) => {
  e.preventDefault();

  const query = messageSearch.trim();

  if (!query || !currentConversation) return;

  try {
    setIsSearchingMessages(true);
    setMessageSearchError("");

    const response = await api.get(
      `/messages/conversation/${currentConversation.id}/search`,
      {
        params: { query },
      }
    );

    setMessageSearchResults(response.data || []);
  } catch (error) {
    console.error("Message search failed:", error);

    setMessageSearchError(
      error.response?.data?.message ||
        "Unable to search messages. Please try again."
    );

    setMessageSearchResults([]);
  } finally {
    setIsSearchingMessages(false);
  }
};

  const conversationImages = useMemo(() => {
  return (currentConversation?.messages || []).flatMap((msg) =>
    (msg.attachments || [])
      .filter((attachment) =>
        attachment.contentType?.startsWith("image/")
      )
      .map((attachment) => ({
        ...attachment,
        messageId: msg.id,
      }))
  );
}, [currentConversation?.messages]);

  const currentPresenceText = currentConversation
    ? currentConversation.online
      ? "Active now"
      : formatLastSeen(currentConversation.lastSeen)
    : "";

  const filteredConversations = useMemo(() => {
    return conversations.filter((conversation) =>
      conversation.name.toLowerCase().includes(search.toLowerCase())
    );
  }, [conversations, search]);

  const filteredContacts = useMemo(() => {
  const query = contactSearch.trim().toLowerCase();

  if (!query) return contacts;

  return contacts.filter((contact) =>
    [contact.username, contact.email]
      .filter(Boolean)
      .some((value) => value.toLowerCase().includes(query))
  );
}, [contacts, contactSearch]);

  const totalUnread = conversations.reduce(
    (total, conversation) => total + conversation.unread,
    0
  );

  // Load authenticated user and conversations.
  useEffect(() => {
    let active = true;

    const loadWorkspace = async () => {
      setIsLoading(true);
      setLoadError("");

      try {
        const [profileResponse, conversationsResponse] =
          await Promise.all([
            api.get("/users/me"),
            api.get("/conversations"),
          ]);

        if (!active) return;

        const profile = profileResponse.data;
        const userId = profile.id;

        setCurrentUser(profile);

        const mappedConversations = (
          conversationsResponse.data || []
        ).map((conversation, index) => {
          const participants = conversation.participants || [];

          const otherParticipants = participants.filter(
            (participant) =>
              Number(participant.userId) !== Number(userId)
          );

          const isGroup = conversation.type === "GROUP";

          const displayName = isGroup
            ? conversation.name || "Group conversation"
            : otherParticipants[0]?.username ||
              conversation.name ||
              "Direct message";

          const avatarPerson = isGroup
            ? { name: displayName }
            : {
                name: displayName,
                profileImage: otherParticipants[0]?.profileImage,
                online: otherParticipants[0]?.online || false,
                lastSeen: otherParticipants[0]?.lastSeen || null,
              };

          return {
            id: conversation.id,
            name: displayName,
            description: conversation.description || "",
            createdById: conversation.createdById,
            groupImage: conversation.groupImage || null,
            avatar: getInitials(displayName),
            profileImage: avatarPerson.profileImage,
            color: avatarColors[index % avatarColors.length],
            online: isGroup
              ? otherParticipants.some(
                  (participant) => participant.online
                )
              : avatarPerson.online,
            lastSeen: isGroup ? null : avatarPerson.lastSeen,
            unread: 0,
            time: formatTime(
              conversation.updatedAt || conversation.createdAt
            ),
            preview: "No messages yet",
            messages: [],
            type: conversation.type,
            participants,
          };
        });

       const conversationsWithUnread = await Promise.all(
  mappedConversations.map(async (conversation) => {
    try {
      const response = await api.get(
        `/messages/conversation/${conversation.id}/unread-count`
      );

      return {
        ...conversation,
        unread: Number(response.data) || 0,
      };
    } catch (error) {
      console.error(
        `Failed to load unread count for conversation ${conversation.id}:`,
        error
      );

      return conversation;
    }
  })
);

if (!active) return;

setConversations(conversationsWithUnread);

setSelectedId((previousId) => {
  if (previousId === null || previousId === undefined) {
    return null;
  }

  const matchingConversation = conversationsWithUnread.find(
    (item) => String(item.id) === String(previousId)
  );

  return matchingConversation?.id ?? null;
});
      } catch (error) {
        if (!active) return;

        console.error("Failed to load Syncore workspace:", error);

        if (
          error.response?.status === 401 ||
          error.response?.status === 403
        ) {
          authService.logout();
          navigate("/login", { replace: true });
          return;
        }

        setLoadError(
          error.response?.data?.message ||
            "Unable to load your conversations. Please check that the backend is running."
        );
      } finally {
        if (active) setIsLoading(false);
      }
    };

    loadWorkspace();

    return () => {
      active = false;
    };
  }, [navigate, conversationRefreshKey]);

  useEffect(() => {
  if (!currentUser?.id || !currentUser?.profileImage) {
    setProfileImageUrl("");
    return;
  }

  let active = true;
  let objectUrl = null;

  const loadProfileImage = async () => {
    try {
      const response = await api.get(
        `/users/${currentUser.id}/profile-image`,
        { responseType: "blob" }
      );

      objectUrl = URL.createObjectURL(response.data);

      if (active) {
        setProfileImageUrl(objectUrl);
      }
    } catch (error) {
      console.error("Profile image loading failed:", error);
      if (active) {
        setProfileImageUrl("");
      }
    }
  };

  loadProfileImage();

  return () => {
    active = false;

    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  };
}, [currentUser?.id, currentUser?.profileImage]);

const conversationAvatarKey = conversations
    .map((conversation) =>
        `${conversation.id}:${conversation.type}:${conversation.groupImage || ""}:${(conversation.participants || [])
            .map((participant) =>
                `${participant.userId}:${participant.profileImage || ""}`
            )
            .join(",")}`
    )
    .join("|");

// Load profile pictures for direct conversations.

// Load profile pictures for direct conversations and group photos.
useEffect(() => {
  if (!currentUser?.id || conversations.length === 0) {
    setConversationAvatarUrls({});
    return;
  }

  let active = true;
  const objectUrls = [];

  const loadConversationAvatars = async () => {
    const avatarEntries = await Promise.all(
      conversations.map(async (conversation) => {
        try {
          let response;

          if (conversation.type === "DIRECT") {
            const otherParticipant = (conversation.participants || []).find(
              (participant) =>
                Number(participant.userId) !== Number(currentUser.id) &&
                participant.profileImage
            );

            if (!otherParticipant) return null;

            response = await api.get(
              `/users/${otherParticipant.userId}/profile-image`,
              { responseType: "blob" }
            );
          } else if (
            conversation.type === "GROUP" &&
            conversation.groupImage
          ) {
            response = await api.get(
              `/conversations/${conversation.id}/photo`,
              { responseType: "blob" }
            );
          } else {
            return null;
          }

          const imageUrl = URL.createObjectURL(response.data);

          if (!active) {
            URL.revokeObjectURL(imageUrl);
            return null;
          }

          objectUrls.push(imageUrl);

          return [conversation.id, imageUrl];
        } catch (error) {
          console.error("Conversation avatar loading failed:", error);
          return null;
        }
      })
    );

    if (active) {
      setConversationAvatarUrls(
        Object.fromEntries(avatarEntries.filter(Boolean))
      );
    }
  };

  loadConversationAvatars();

  return () => {
    active = false;
    objectUrls.forEach((url) => URL.revokeObjectURL(url));
  };
}, [conversationAvatarKey, currentUser?.id]);


// Establish authenticated WebSocket connection.
useEffect(() => {
  const token = localStorage.getItem("token");

  if (!token) {
    navigate("/login", { replace: true });
    return undefined;
  }

  const socket = createWebSocketClient({
    token,

    onConnect: () => {
    setSocketConnected(true);

    // Subscribe to real-time notifications.
    socketRef.current?.subscribeToNotifications((notification) => {
        console.log("New real-time notification:", notification);
        loadNotifications();
    });

    // Subscribe to incoming voice and video call signals.
    socketRef.current?.subscribeToCalls(async (signal) => {
    console.log("Incoming call signal:", signal);

    const callService = callServiceRef.current;

    if (!callService) return;

    try {
        switch (signal.type) {
            case "INVITE":
              console.log("CALLER DETAILS RECEIVED:", {
    senderUsername: signal.senderUsername,
    senderUserId: signal.senderUserId,
    senderProfileImage: signal.senderProfileImage
});
        setIncomingCall({
        ...signal,
        callerName: signal.senderUsername || "Unknown caller",
        callerProfileImage: signal.senderProfileImage || null
        });
        setCallStatus("RINGING");
        break;

            case "OFFER":
                await callService.handleOffer(signal);
                break;

            case "ACCEPT":
                if (!activeCallRef.current) {
                console.warn("Received ACCEPT but no active outgoing call exists.");
                break;
                }

                await callService.createOffer(activeCallRef.current);
                setCallStatus("CONNECTING");
                break;

            case "ANSWER":
                await callService.handleAnswer(signal);
                setCallStatus("CONNECTED");
                break;

            case "ICE_CANDIDATE":
                await callService.handleIceCandidate(signal);
                break;

            case "CAMERA_STATE":
                setIsRemoteCameraEnabled(Boolean(signal.cameraEnabled));
                break;

            case "SCREEN_SHARE_STATE":
                setIsRemoteScreenSharing(Boolean(signal.screenSharing));
                break;

            case "END":
            case "REJECT":
                callService.endCall();
                break;

            default:
                console.warn("Unknown call signal:", signal.type);
        }
    } catch (error) {
        console.error("Call signal handling failed:", error);
    }
});
},



    onError: (error) => {
      console.error(
        "Syncore real-time connection issue:",
        error
      );

      setSocketConnected(false);
    },
  });

  socketRef.current = socket;
  socket.connect();

  return () => {
    setSocketConnected(false);
    socketRef.current = null;
    socket.disconnect();
  };
}, [navigate]);


  // Load all registered users for the Contacts section.
useEffect(() => {
  if (
  (activeNav !== "contacts" && !(activeNav === "messages" && !selectedId)) ||
  !currentUser?.id
) return;
  let active = true;

  const loadContacts = async () => {
    try {
      const response = await api.get("/users");

      if (!active) return;

      const allContacts = (response.data || []).filter(
        (user) => Number(user.id) !== Number(currentUser.id)
      );

      setContacts(allContacts);
    } catch (error) {
      console.error("Failed to load contacts:", error);
    }
  };

  loadContacts();

  return () => {
    active = false;
  };
}, [activeNav, currentUser?.id, selectedId]);

  // Load conversation history, receipts, and saved reactions.
  useEffect(() => {
    if (!selectedId || !currentUser) return undefined;

    let active = true;

    const loadConversationHistory = async () => {
      try {
        const [messagesResponse, receiptsResponse] =
          await Promise.all([
            api.get(`/messages/conversation/${selectedId}`),

            api.get(`/conversation/${selectedId}`).catch((error) => {
              console.error(
                "Failed to load conversation receipts:",
                error
              );

              return { data: [] };
            }),
          ]);

        const messagesWithReactions = await Promise.all(
          (messagesResponse.data || []).map(async (item) => {
            try {
              const response = await api.get(
                `/reactions/${item.id}`
              );

              return {
                ...item,
                reactions: response.data || [],
              };
            } catch (error) {
              console.error(
                `Failed to load reactions for message ${item.id}:`,
                error
              );

              return {
                ...item,
                reactions: [],
              };
            }
          })
        );

        if (!active) return;

        const receipts = receiptsResponse.data || [];

        const messages = messagesWithReactions.map((item) => {
          const mappedMessage = mapMessage(item, currentUser.id);

          if (!mappedMessage.sent) {
            return mappedMessage;
          }

          const messageReceipts = receipts.filter(
            (receipt) =>
              Number(receipt.messageId) === Number(item.id)
          );

          if (messageReceipts.length === 0) {
            return mappedMessage;
          }

          const allRead = messageReceipts.every(
            (receipt) => receipt.readAt != null
          );

          const allDelivered = messageReceipts.every(
            (receipt) => receipt.deliveredAt != null
          );

          let deliveryStatus = "sent";

          if (allRead) {
            deliveryStatus = "read";
          } else if (allDelivered) {
            deliveryStatus = "delivered";
          }

          return {
            ...mappedMessage,
            deliveryStatus,
            receipts: messageReceipts.map((receipt) => ({
              userId: receipt.userId,
              username: receipt.username,
              deliveredAt: receipt.deliveredAt,
              readAt: receipt.readAt,
            })),
          };
        });

        if (socketConnected && socketRef.current) {
          socketRef.current.sendRead(selectedId);
        }

        setConversations((previous) =>
  previous.map((conversation) =>
    Number(conversation.id) === Number(selectedId)
      ? {
          ...conversation,
          unread: 0,
          messages,
          preview:
            messages.at(-1)?.text || "No messages yet",
          time: messages.at(-1)?.time || conversation.time,
        }
      : conversation
  )
);
      } catch (error) {
        if (!active) return;

        console.error(
          "Failed to load conversation messages:",
          error
        );

        if (
          error.response?.status === 401 ||
          error.response?.status === 403
        ) {
          authService.logout();
          navigate("/login", { replace: true });
        }
      }
    };

    loadConversationHistory();

    return () => {
      active = false;
    };
  }, [selectedId, currentUser, navigate, socketConnected]);


  const conversationIdsKey = conversations
  .map((conversation) => conversation.id)
  .join(",");
  // Subscribe to the currently selected conversation.
  // Subscribe to all conversations for real-time updates.
useEffect(() => {
  if (
    !socketConnected ||
    !currentUser ||
    !socketRef.current ||
    conversations.length === 0
  ) {
    return undefined;
  }

  const subscriptions = conversations.map((conversation) =>
    socketRef.current.subscribeToConversation(
      conversation.id,
      (item) => {
          console.log("WEBSOCKET EVENT RECEIVED:", item);

          // Handle delivery receipt events.
          if (item.type === "DELIVERED") {
            if (
              Number(item.userId) === Number(currentUser.id)
            ) {
              return;
            }

            const deliveredAt = new Date().toISOString();

            setConversations((previous) =>
              previous.map((conversation) => {
                if (
                  Number(conversation.id) !==
                  Number(item.conversationId)
                ) {
                  return conversation;
                }

                return {
                  ...conversation,

                  messages: conversation.messages.map((msg) => {
                    if (
                      Number(msg.id) !== Number(item.messageId) ||
                      !msg.sent
                    ) {
                      return msg;
                    }

                    const updatedReceipts = (
                      msg.receipts || []
                    ).map((receipt) => {
                      if (
                        Number(receipt.userId) ===
                        Number(item.userId)
                      ) {
                        return {
                          ...receipt,
                          deliveredAt:
                            receipt.deliveredAt || deliveredAt,
                        };
                      }

                      return receipt;
                    });

                    const allDelivered =
                      updatedReceipts.length > 0 &&
                      updatedReceipts.every(
                        (receipt) => receipt.deliveredAt
                      );

                    const allRead =
                      updatedReceipts.length > 0 &&
                      updatedReceipts.every(
                        (receipt) => receipt.readAt
                      );

                    let deliveryStatus = "sent";

                    if (allRead) {
                      deliveryStatus = "read";
                    } else if (allDelivered) {
                      deliveryStatus = "delivered";
                    }

                    return {
                      ...msg,
                      receipts: updatedReceipts,
                      deliveryStatus,
                    };
                  }),
                };
              })
            );

            return;
          }

          // Handle read receipt events.
          if (item.type === "READ") {
            if (
              Number(item.userId) === Number(currentUser.id)
            ) {
              return;
            }

            const readMessageIds = new Set(
              (item.messageIds || []).map(Number)
            );

            const readAt = new Date().toISOString();

            setConversations((previous) =>
              previous.map((conversation) => {
                if (
                  Number(conversation.id) !==
                  Number(item.conversationId)
                ) {
                  return conversation;
                }

                return {
                  ...conversation,

                  messages: conversation.messages.map((msg) => {
                    if (
                      !msg.sent ||
                      !readMessageIds.has(Number(msg.id))
                    ) {
                      return msg;
                    }

                    const updatedReceipts = (
                      msg.receipts || []
                    ).map((receipt) => {
                      if (
                        Number(receipt.userId) ===
                        Number(item.userId)
                      ) {
                        return {
                          ...receipt,
                          deliveredAt:
                            receipt.deliveredAt || readAt,
                          readAt: receipt.readAt || readAt,
                        };
                      }

                      return receipt;
                    });

                    const allRead =
                      updatedReceipts.length > 0 &&
                      updatedReceipts.every(
                        (receipt) => receipt.readAt
                      );

                    const allDelivered =
                      updatedReceipts.length > 0 &&
                      updatedReceipts.every(
                        (receipt) => receipt.deliveredAt
                      );

                    let deliveryStatus = "sent";

                    if (allRead) {
                      deliveryStatus = "read";
                    } else if (allDelivered) {
                      deliveryStatus = "delivered";
                    }

                    return {
                      ...msg,
                      receipts: updatedReceipts,
                      deliveryStatus,
                    };
                  }),
                };
              })
            );

            return;
          }

          // Handle real-time reaction events.
          if (
            item.type === "REACTION_ADDED" ||
            item.type === "REACTION_REMOVED"
          ) {
            setConversations((previous) =>
              previous.map((conversation) => {
                if (
                  Number(conversation.id) !==
                  Number(item.conversationId)
                ) {
                  return conversation;
                }

                return {
                  ...conversation,

                  messages: conversation.messages.map((msg) => {
                    if (
                      Number(msg.id) !== Number(item.messageId)
                    ) {
                      return msg;
                    }

                    const existingReactions =
                      msg.reactions || [];

                    if (item.type === "REACTION_ADDED") {
                      const alreadyExists =
                        existingReactions.some(
                          (reaction) =>
                            Number(reaction.id) ===
                            Number(item.reactionId)
                        );

                      if (alreadyExists) return msg;

                      return {
                        ...msg,
                        reactions: [
                          ...existingReactions,
                          {
                            id: item.reactionId,
                            messageId: item.messageId,
                            userId: item.userId,
                            username: item.username,
                            emoji: item.emoji,
                          },
                        ],
                      };
                    }

                    return {
                      ...msg,
                      reactions: existingReactions.filter(
                        (reaction) =>
                          !(
                            Number(reaction.userId) ===
                              Number(item.userId) &&
                            reaction.emoji === item.emoji
                          )
                      ),
                    };
                  }),
                };
              })
            );

            return;
          }

          // HANDLE REAL-TIME MESSAGE EDIT
if (item.type === "MESSAGE_EDITED") {
  const updatedMessage = mapMessage(
    item.message,
    currentUser.id
  );

  setConversations((previous) =>
    previous.map((conversation) => {
      // This subscription is for the currently selected conversation.
      if (
  Number(conversation.id) !== Number(item.conversationId)
) {
  return conversation;
}

      const updatedMessages = conversation.messages.map((msg) =>
        Number(msg.id) === Number(updatedMessage.id)
          ? {
              ...msg,
              ...updatedMessage,
              receipts: msg.receipts || [],
              reactions: msg.reactions || [],
            }
          : msg
      );

      return {
        ...conversation,
        messages: updatedMessages,
        preview:
          updatedMessages.at(-1)?.text || "No messages yet",
      };
    })
  );

  setEditingMessageId(null);
  setEditingContent("");
  setIsSavingMessage(false);

  return;
}


// HANDLE REAL-TIME MESSAGE DELETE
if (item.type === "MESSAGE_DELETED") {
  setConversations((previous) =>
    previous.map((conversation) => {
      if (
        Number(conversation.id) !==
        Number(item.conversationId)
      ) {
        return conversation;
      }

      const updatedMessages = conversation.messages.map((msg) => {
        if (Number(msg.id) === Number(item.messageId)) {
          return {
            ...msg,
            text: msg.sent
              ? "You deleted this message"
              : "This message was deleted",
            deleted: true,
            edited: false,
            reactions: [],
          };
        }

        if (
          Number(msg.replyToMessageId) === Number(item.messageId)
        ) {
          return {
            ...msg,
            replyToContent: "This message was deleted",
          };
        }

        return msg;
      });

      return {
        ...conversation,
        messages: updatedMessages,
        preview:
          updatedMessages.at(-1)?.text || "No messages yet",
      };
    })
  );

  setDeletingMessageId(null);

  setEditingMessageId((previous) =>
    Number(previous) === Number(item.messageId) ? null : previous
  );

  return;
}

// HANDLE REAL-TIME PIN / UNPIN EVENTS
if (
  item.type === "MESSAGE_PINNED" ||
  item.type === "MESSAGE_UNPINNED"
) {
  setConversations((previous) =>
    previous.map((conversation) => {
      if (
        Number(conversation.id) !== Number(item.conversationId)
      ) {
        return conversation;
      }

      return {
        ...conversation,
        messages: conversation.messages.map((msg) =>
          Number(msg.id) === Number(item.messageId)
            ? {
                ...msg,
                pinned: Boolean(item.pinned),
              }
            : msg
        ),
      };
    })
  );

  return;
}


          // Handle typing events.
          if (typeof item.typing === "boolean") {
            const typingUserId = Number(item.userId);

            if (
              typingUserId === Number(currentUser.id)
            ) {
              return;
            }

            if (typingTimeoutsRef.current[typingUserId]) {
              clearTimeout(
                typingTimeoutsRef.current[typingUserId]
              );

              delete typingTimeoutsRef.current[typingUserId];
            }

            if (item.typing) {
              setTypingUsers((previous) => {
                const withoutUser = previous.filter(
                  (user) =>
                    Number(user.userId) !== typingUserId
                );

                return [
                  ...withoutUser,
                  {
                    userId: typingUserId,
                    username: item.username || "Someone",
                  },
                ];
              });

              typingTimeoutsRef.current[typingUserId] =
                setTimeout(() => {
                  setTypingUsers((previous) =>
                    previous.filter(
                      (user) =>
                        Number(user.userId) !== typingUserId
                    )
                  );

                  delete typingTimeoutsRef.current[
                    typingUserId
                  ];
                }, 3000);
            } else {
              setTypingUsers((previous) =>
                previous.filter(
                  (user) =>
                    Number(user.userId) !== typingUserId
                )
              );
            }

            return;
          }

          // Handle incoming and outgoing messages.
          const incoming = mapMessage(item, currentUser.id);
          // Count new messages in the currently open chat when scrolled up.
if (
  !incoming.sent &&
  Number(selectedIdRef.current) === Number(item.conversationId) &&
  !isNearBottomRef.current
) {
  setNewMessagesCount((count) => count + 1);
}

          if (
            !incoming.sent &&
            !deliveredMessageIdsRef.current.has(
              Number(incoming.id)
            )
          ) {
            deliveredMessageIdsRef.current.add(
              Number(incoming.id)
            );

            socketRef.current?.sendDelivered(incoming.id);
          }

          setConversations((previous) =>
            previous.map((conversation) => {
              if (
                Number(conversation.id) !==
                Number(item.conversationId)
              ) {
                return conversation;
              }

              const alreadyExists =
                conversation.messages.some(
                  (existing) =>
                    Number(existing.id) === Number(incoming.id)
                );

              if (alreadyExists) return conversation;

              const messageToAdd = incoming.sent
                ? {
                    ...incoming,
                    receipts: (
                      conversation.participants || []
                    )
                      .filter(
                        (participant) =>
                          Number(participant.userId) !==
                          Number(currentUser.id)
                      )
                      .map((participant) => ({
                        userId: participant.userId,
                        username: participant.username,
                        deliveredAt: null,
                        readAt: null,
                      })),
                  }
                : incoming;

              return {
                ...conversation,
                messages: [
                  ...conversation.messages,
                  messageToAdd,
                ],
                preview: incoming.text,
                time: incoming.time || "Now",
                unread:
                  Number(item.senderId) ===
                    Number(currentUser.id) ||
                 Number(selectedIdRef.current) === Number(conversation.id)
                    ? 0
                    : conversation.unread + 1,
              };
            })
          );
        }
      ));

    return () => {
  subscriptions.forEach((subscription) =>
    subscription?.unsubscribe()
  );
};
}, [socketConnected, conversationIdsKey, currentUser]);

  // Receive live online/offline updates.
  useEffect(() => {
    if (
      !socketConnected ||
      !currentUser ||
      !socketRef.current?.client
    ) {
      return undefined;
    }

    const subscription =
      socketRef.current.client.subscribe(
        "/topic/presence",
        (frame) => {
          try {
            const presence = JSON.parse(frame.body);
            const changedUserId = Number(presence.userId);
            setContacts((previous) =>
  previous.map((contact) =>
    Number(contact.id) === changedUserId
      ? {
          ...contact,
          online: Boolean(presence.online),
          lastSeen: presence.lastSeen || contact.lastSeen || null,
        }
      : contact
  )
);

            setConversations((previous) =>
              previous.map((conversation) => {
                const updatedParticipants = (
                  conversation.participants || []
                ).map((participant) =>
                  Number(participant.userId) === changedUserId
                    ? {
                        ...participant,
                        online: Boolean(presence.online),
                        lastSeen:
                          presence.lastSeen ||
                          participant.lastSeen ||
                          null,
                      }
                    : participant
                );

                const otherParticipants =
                  updatedParticipants.filter(
                    (participant) =>
                      Number(participant.userId) !==
                      Number(currentUser.id)
                  );

                const isGroup =
                  conversation.type === "GROUP";

                const otherParticipant =
                  otherParticipants[0];

                return {
                  ...conversation,
                  participants: updatedParticipants,
                  online: isGroup
                    ? otherParticipants.some(
                        (participant) => participant.online
                      )
                    : Boolean(otherParticipant?.online),
                  lastSeen: isGroup
                    ? null
                    : otherParticipant?.lastSeen || null,
                  profileImage: isGroup
                    ? conversation.profileImage
                    : otherParticipant?.profileImage ||
                      conversation.profileImage,
                };
              })
            );
          } catch (error) {
            console.error(
              "Failed to process presence update:",
              error
            );
          }
        }
      );

    return () => subscription.unsubscribe();
  }, [socketConnected, currentUser]);

  // Stop typing indicator.
  const stopTyping = () => {
    if (typingStopTimeoutRef.current) {
      clearTimeout(typingStopTimeoutRef.current);
      typingStopTimeoutRef.current = null;
    }

    if (
      isTypingRef.current &&
      currentConversation &&
      socketRef.current
    ) {
      socketRef.current.sendTyping(
        currentConversation.id,
        false
      );
    }

    isTypingRef.current = false;
  };

  // Insert selected emoji at the cursor position.
const handleEmojiClick = (emojiData) => {
  const input = messageInputRef.current;

  if (!input) return;

  const start = input.selectionStart;
  const end = input.selectionEnd;

  const newMessage =
    message.substring(0, start) +
    emojiData.emoji +
    message.substring(end);

  setMessage(newMessage);
  setShowEmojiPicker(false);

  requestAnimationFrame(() => {
    input.focus();

    const cursorPosition = start + emojiData.emoji.length;

    input.setSelectionRange(
      cursorPosition,
      cursorPosition
    );
  });
};

  // Handle message input.
  const handleMessageChange = (e) => {
    const value = e.target.value;

    setMessage(value);

    if (
      !currentConversation ||
      !socketConnected ||
      !socketRef.current
    ) {
      return;
    }

    if (value.trim()) {
      if (!isTypingRef.current) {
        socketRef.current.sendTyping(
          currentConversation.id,
          true
        );

        isTypingRef.current = true;
      }

      if (typingStopTimeoutRef.current) {
        clearTimeout(typingStopTimeoutRef.current);
      }

      typingStopTimeoutRef.current = setTimeout(() => {
        if (
          isTypingRef.current &&
          socketRef.current
        ) {
          socketRef.current.sendTyping(
            currentConversation.id,
            false
          );
        }

        isTypingRef.current = false;
        typingStopTimeoutRef.current = null;
      }, 900);
    } else {
      stopTyping();
    }
  };


// Export the currently selected conversation as a text file.
const handleExportChat = () => {
  if (!currentConversation) return;

  const messages = currentConversation.messages || [];

  if (messages.length === 0) {
    alert("There are no messages to export.");
    return;
  }

  const conversationName =
    currentConversation.name || "Chat Conversation";

  const exportContent = [
    `Conversation: ${conversationName}`,
    `Exported on: ${new Date().toLocaleString()}`,
    "========================================",
    "",
    ...messages.map((message) => {
      const sender = message.senderUsername || "Unknown User";
      const timestamp = message.createdAt
        ? new Date(message.createdAt).toLocaleString()
        : message.time || "";

      const content = message.deleted
        ? "This message was deleted."
        : message.text || "";

      const attachmentInfo = message.attachments?.length
        ? `\nAttachments: ${message.attachments.length} file(s)`
        : "";

      return `[${timestamp}] ${sender}: ${content}${attachmentInfo}`;
    }),
  ].join("\n");

  const blob = new Blob([exportContent], {
    type: "text/plain;charset=utf-8",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  const safeName = conversationName.replace(
    /[^a-z0-9-_]/gi,
    "_"
  );

  link.href = url;
  link.download = `${safeName}_chat.txt`;

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);

  setShowMoreOptions(false);
};

// Clear conversation history for the current user only.
const handleClearConversation = async () => {
  if (!currentConversation) return;

  try {
    setIsClearingConversation(true);

    await api.delete(
      `/messages/conversation/${currentConversation.id}/clear`
    );

    setConversations((previous) =>
      previous.map((conversation) =>
        Number(conversation.id) === Number(currentConversation.id)
          ? {
              ...conversation,
              messages: []
            }
          : conversation
      )
    );

    setShowClearConversationConfirm(false);
    setShowMoreOptions(false);
    setShowMessageSearch(false);
    setMessageSearch("");

  } catch (error) {
    console.error("Failed to clear conversation:", error);

    alert(
      error.response?.data?.message ||
      "Unable to clear conversation. Please try again."
    );
  } finally {
    setIsClearingConversation(false);
  }
};

  // Start replying to a message.
  const handleStartReply = (item) => {
    if (item.deleted) return;

    setReplyingTo(item);
    setActiveReactionMessageId(null);
    setEditingMessageId(null);
    setEditingContent("");
    setMessageActionError("");
  };

  // Start editing a message.
  const handleStartEdit = (item) => {
    if (
      Number(item.senderId) !== Number(currentUser?.id) ||
      item.deleted
    ) {
      return;
    }

    setEditingMessageId(item.id);
    setEditingContent(item.text);
    setMessageActionError("");
    setReplyingTo(null);
    setActiveReactionMessageId(null);
  };

// Cancel message editing.
const handleCancelEdit = () => {
  setEditingMessageId(null);
  setEditingContent("");
  setMessageActionError("");
};

  // Save edited message through WebSocket.
const handleSaveEdit = (messageId) => {
  const trimmedContent = editingContent.trim();

  if (!trimmedContent) {
    setMessageActionError("Message cannot be empty.");
    return;
  }

  if (!socketConnected || !socketRef.current) {
    setMessageActionError(
      "Real-time connection is not ready. Please try again."
    );
    return;
  }

  try {
    setIsSavingMessage(true);
    setMessageActionError("");

    socketRef.current.sendEditMessage(
      messageId,
      trimmedContent
    );

    setEditingMessageId(null);
    setEditingContent("");
    setIsSavingMessage(false);
  } catch (error) {
    console.error("Failed to send edit request:", error);

    setMessageActionError(
      "Unable to edit message. Please try again."
    );

    setIsSavingMessage(false);
  }
};

  // Delete a message.
  // Delete a message through WebSocket.
// Delete a message through WebSocket.
const handleDeleteMessage = (messageId) => {
  if (!messageId) return;

  if (!socketConnected || !socketRef.current) {
    setMessageActionError(
      "Real-time connection is not ready. Please try again."
    );
    return;
  }

  try {
    setDeletingMessageId(messageId);
    setMessageActionError("");

    socketRef.current.sendDeleteMessage(messageId);
  } catch (error) {
    console.error("Failed to send delete request:", error);

    setMessageActionError(
      "Unable to delete message. Please try again."
    );

    setDeletingMessageId(null);
  }
};

  // Send message.
  const sendMessage = (e) => {
    e.preventDefault();

    const content = message.trim();

    if (!content || !currentConversation) return;

    if (!socketConnected || !socketRef.current) {
      setLoadError(
        "Real-time connection is not ready. Please wait and try again."
      );
      return;
    }

    stopTyping();

    socketRef.current.sendMessage(
      currentConversation.id,
      content,
      replyingTo?.id || null
    );

    setMessage("");
    setReplyingTo(null);
  };

  // Upload an attachment to the current conversation.
const handleUploadFile = async (file) => {
  if (!file || !currentConversation) return false;

  const formData = new FormData();
  formData.append("conversationId", currentConversation.id);
  formData.append("file", file);

  try {
    setIsUploadingFile(true);
    setAttachmentError("");

    const response = await api.post(
      "/messages/attachments",
      formData
    );

    const uploadedMessage = mapMessage(
      response.data,
      currentUser.id
    );

    setConversations((previous) =>
      previous.map((conversation) => {
        if (
          Number(conversation.id) !==
          Number(currentConversation.id)
        ) {
          return conversation;
        }

        const alreadyExists = conversation.messages.some(
          (item) =>
            Number(item.id) === Number(uploadedMessage.id)
        );

        return {
          ...conversation,
          messages: alreadyExists
            ? conversation.messages
            : [...conversation.messages, uploadedMessage],
          preview: uploadedMessage.text,
          time: uploadedMessage.time || "Now",
        };
      })
    );

    setSelectedFile(null);
    return true;

  } catch (error) {
    console.error("Attachment upload failed:", error);

    setAttachmentError(
      error.response?.data?.message ||
        "Unable to upload attachment. Please try again."
    );
     return false;
  } finally {
    setIsUploadingFile(false);

  }
};

// Start voice recording
const startVoiceRecording = async () => {
  let stream = null;

  try {
    if (!navigator.mediaDevices?.getUserMedia) {
      setAttachmentError("Microphone recording is not supported in this browser.");
      return;
    }

    stream = await navigator.mediaDevices.getUserMedia({
    audio: true,
    });

    const mimeType = [
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/ogg;codecs=opus",
      "audio/mp4",
    ].find((type) => MediaRecorder.isTypeSupported(type));

    const recorder = mimeType
      ? new MediaRecorder(stream, { mimeType })
      : new MediaRecorder(stream);

    audioChunksRef.current = [];

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        audioChunksRef.current.push(event.data);
      }
    };

    recorder.onstop = () => {
      const audioBlob = new Blob(audioChunksRef.current, {
        type: recorder.mimeType || "audio/webm",
      });

      const extension = audioBlob.type.includes("ogg")
        ? "ogg"
        : audioBlob.type.includes("mp4")
          ? "m4a"
          : "webm";

      const audioFile = new File(
        [audioBlob],
        `voice-message-${Date.now()}.${extension}`,
        { type: audioBlob.type }
      );

      setRecordedAudio(audioFile);

      stream.getTracks().forEach((track) => track.stop());
    };

    mediaRecorderRef.current = recorder;
    recorder.start();

    setRecordingDuration(0);
    setAttachmentError("");
    setIsRecording(true);
  } catch (error) {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }

    console.error("Microphone recording failed:", error);
    setAttachmentError(
      "Unable to access microphone. Please allow microphone permission."
    );
  }
};

// Stop voice recording
const stopVoiceRecording = () => {
  if (
    mediaRecorderRef.current &&
    mediaRecorderRef.current.state !== "inactive"
  ) {
    mediaRecorderRef.current.stop();
  }

  setIsRecording(false);
};

// Send recorded voice message
const sendRecordedAudio = async () => {
  if (!recordedAudio || isUploadingFile) return;

  const uploaded = await handleUploadFile(recordedAudio);

  if (uploaded) {
    setRecordedAudio(null);
    setRecordingDuration(0);
  }
};


// Star or unstar a message.
const handleToggleStar = async (messageId) => {
  if (starActionLoadingId !== null) return;

  const isStarred = starredMessageIds.some(
    (id) => Number(id) === Number(messageId)
  );

  try {
    setStarActionLoadingId(messageId);

    if (isStarred) {
      await api.delete(`/starred-messages/${messageId}`);

      setStarredMessageIds((previous) =>
        previous.filter(
          (id) => Number(id) !== Number(messageId)
        )
      );
setStarredMessages((previous) =>
  previous.filter(
    (item) => Number(item.messageId) !== Number(messageId)
  )
);

    } else {
      await api.post(`/starred-messages/${messageId}`);
      await loadStarredMessages();

      setStarredMessageIds((previous) =>
        previous.some(
          (id) => Number(id) === Number(messageId)
        )
          ? previous
          : [...previous, messageId]
      );
    }
  } catch (error) {
    console.error("Star action failed:", error);

    setMessageActionError(
      error.response?.data?.message ||
        "Unable to update starred message."
    );
  } finally {
    setStarActionLoadingId(null);
  }
};

// Pin or unpin a message
const handleTogglePin = async (item) => {
  try {
    const isPinned = Boolean(item.pinned);

    const response = await api.put(
      `/messages/${item.id}/${isPinned ? "unpin" : "pin"}`
    );

    const updatedMessage = response.data;

    setConversations((previous) =>
      previous.map((conversation) => {
        if (
          Number(conversation.id) !==
          Number(updatedMessage.conversationId)
        ) {
          return conversation;
        }

        return {
          ...conversation,
          messages: conversation.messages.map((msg) =>
            Number(msg.id) === Number(updatedMessage.id)
              ? {
                  ...msg,
                  pinned: Boolean(updatedMessage.pinned),
                }
              : msg
          ),
        };
      })
    );
  } catch (error) {
    console.error("Pin/unpin message failed:", error);

    setMessageActionError(
      error.response?.data?.message ||
        "Unable to update pinned message."
    );
  }
};

// Open the forward message dialog
const handleStartForward = (item) => {
  setMessageToForward(item);
  setSelectedForwardConversationId("");
  setForwardError("");
  setShowForwardModal(true);
};

// Forward the selected message to another conversation
// Forward the selected message to another conversation
const handleSubmitForward = async () => {
  if (!messageToForward || !selectedForwardConversationId) {
    setForwardError("Please select a conversation.");
    return;
  }

  try {
    setIsForwarding(true);
    setForwardError("");

    const targetConversationId = Number(
      selectedForwardConversationId
    );

    const response = await api.post(
      `/messages/${messageToForward.id}/forward`,
      {
        targetConversationId,
      }
    );

    const forwardedMessage = mapMessage(
      response.data,
      currentUser.id
    );

    setConversations((previous) =>
      previous.map((conversation) => {
        if (
          Number(conversation.id) !== targetConversationId
        ) {
          return conversation;
        }

        const alreadyExists = conversation.messages.some(
          (item) =>
            Number(item.id) === Number(forwardedMessage.id)
        );

        const updatedMessages = alreadyExists
          ? conversation.messages
          : [...conversation.messages, forwardedMessage];

        return {
          ...conversation,
          messages: updatedMessages,
          preview: forwardedMessage.text || "Attachment",
          time: forwardedMessage.time || "Now",
        };
      })
    );

    setShowForwardModal(false);
    setMessageToForward(null);
    setSelectedForwardConversationId("");
    setForwardError("");

  } catch (error) {
    console.error("Forward message error:", error);

    setForwardError(
      error.response?.data?.message ||
      error.response?.data ||
      "Unable to forward this message."
    );
  } finally {
    setIsForwarding(false);
  }
};


const handleProfileImageSelect = async (e) => {
  const file = e.target.files?.[0];

  if (!file) return;

  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    setProfileError("Please select a JPG, PNG, or WebP image.");
    e.target.value = "";
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    setProfileError("Profile picture must not exceed 5 MB.");
    e.target.value = "";
    return;
  }

  setProfileError("");

let sourceUrl = null;

try {
    sourceUrl = URL.createObjectURL(file);
    const image = document.createElement("img");

    image.src = sourceUrl;
    await image.decode();

    const width = image.naturalWidth;
    const height = image.naturalHeight;
    const cropSize = Math.min(width, height);

    const sourceX = (width - cropSize) / 2;
    const sourceY = (height - cropSize) * 0.12;

    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;

    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("Unable to process image.");
    }

    context.drawImage(
      image,
      sourceX,
      sourceY,
      cropSize,
      cropSize,
      0,
      0,
      512,
      512
    );



    const croppedBlob = await new Promise((resolve) => {
      canvas.toBlob(resolve, "image/jpeg", 0.90);
    });

    if (!croppedBlob) {
      throw new Error("Unable to crop image.");
    }

    const croppedFile = new File(
      [croppedBlob],
      "profile-picture.jpg",
      { type: "image/jpeg" }
    );

    const previewUrl = URL.createObjectURL(croppedBlob);

setProfileImagePreview((previousUrl) => {
  if (previousUrl) {
    URL.revokeObjectURL(previousUrl);
  }

  return previewUrl;
});

setSelectedProfileFile(croppedFile);

  } catch (error) {
    console.error("Profile image processing failed:", error);
    setProfileError("Unable to process this image. Please try another.");
  } finally {
    if (sourceUrl) {
        URL.revokeObjectURL(sourceUrl);
    }

    e.target.value = "";
}
};



// Save profile changes
const handleSaveProfile = async (e) => {
  e.preventDefault();

  if (!editUsername.trim()) {
    setProfileError("Username cannot be empty.");
    return;
  }

  setIsSavingProfile(true);
  setProfileError("");

  try {

const response = await api.put("/users/me", {
  username: editUsername.trim(),
});

let updatedUser = response.data;

if (selectedProfileFile) {
  const formData = new FormData();
  formData.append("file", selectedProfileFile);

  const imageResponse = await api.post(
    "/users/me/profile-image",
    formData
  );

  updatedUser = imageResponse.data;
}

setCurrentUser(updatedUser);
setSelectedProfileFile(null);
setProfileImagePreview("");
setIsEditingProfile(false);
setProfileError("");

  } catch (error) {
    console.error("Profile update error:", error);

    setProfileError(
      typeof error.response?.data === "string"
        ? error.response.data
        : error.response?.data?.message ||
          "Unable to update profile. Please try again."
    );
  } finally {
    setIsSavingProfile(false);
  }
};

const handleRemoveProfileImage = async () => {
  setIsRemovingProfileImage(true);
  setProfileError("");

  try {
    // Remove the saved image from the backend, if one exists.
    if (currentUser?.profileImage) {
      const response = await api.delete("/users/me/profile-image");
      setCurrentUser(response.data);
    }

    // Clear any newly selected preview.
    if (profileImagePreview) {
      URL.revokeObjectURL(profileImagePreview);
    }

    setSelectedProfileFile(null);
    setProfileImagePreview("");
  } catch (error) {
    console.error("Profile image removal error:", error);

    setProfileError(
      error.response?.data?.message ||
      "Unable to remove profile picture. Please try again."
    );
  } finally {
    setIsRemovingProfileImage(false);
  }
};

  // Add or remove a message reaction.
  const handleReaction = (item, emoji) => {
    if (!socketConnected || !socketRef.current) {
      setLoadError("Real-time connection is not ready.");
      return;
    }

    const existingReaction = (
      item.reactions || []
    ).find(
      (reaction) =>
        Number(reaction.userId) ===
          Number(currentUser.id) &&
        reaction.emoji === emoji
    );

    if (existingReaction) {
      socketRef.current.removeReaction(item.id, emoji);
    } else {
      socketRef.current.sendReaction(item.id, emoji);
    }

    setActiveReactionMessageId(null);
  };

  // Select conversation.
  const selectConversation = (id) => {
    stopTyping();

    setTypingUsers([]);
    setSelectedId(id);
    setActiveNav("messages");
    localStorage.setItem(
  "connectnow_selected_conversation",
  String(id)
);
    setShowInfo(false);
    setMobileSidebarOpen(false);
    setLoadError("");
    setActiveReactionMessageId(null);

    setConversations((previous) =>
      previous.map((conversation) =>
        conversation.id === id
          ? { ...conversation, unread: 0 }
          : conversation
      )
    );
  };

  // Start or open a direct conversation with a contact.
const handleStartChat = async (contact) => {
  try {
    // Check whether a direct conversation already exists.
    const existingConversation = conversations.find(
      (conversation) =>
        conversation.type === "DIRECT" &&
        (conversation.participants || []).some(
          (participant) =>
            Number(participant.userId) === Number(contact.id)
        )
    );

    if (existingConversation) {
      setActiveNav("messages");
      selectConversation(existingConversation.id);
      return;
    }

    // Create a new direct conversation.
    const response = await api.post("/conversations", {
  type: "DIRECT",
  participantIds: [Number(contact.id)],
});

const createdConversation = response.data;
const participants = createdConversation.participants || [];

const otherParticipant = participants.find(
  (participant) =>
    Number(participant.userId) === Number(contact.id)
);

const newConversation = {
  id: createdConversation.id,
  name: otherParticipant?.username || contact.username,
  description: createdConversation.description || "",
  createdById: createdConversation.createdById,
  avatar: getInitials(contact.username || "U"),
  profileImage: otherParticipant?.profileImage || contact.profileImage,
  color: avatarColors[conversations.length % avatarColors.length],
  online: otherParticipant?.online || false,
  lastSeen: otherParticipant?.lastSeen || null,
  unread: 0,
  time: formatTime(
    createdConversation.updatedAt || createdConversation.createdAt
  ),
  preview: "No messages yet",
  messages: [],
  type: createdConversation.type,
  participants,
};

setConversations((previous) => [...previous, newConversation]);

setActiveNav("messages");
selectConversation(newConversation.id);
  } catch (error) {
    console.error("Failed to start direct conversation:", error);
    alert(
      error.response?.data?.message ||
        "Unable to start conversation. Please try again."
    );
  }
};

// Logout.
const handleLogout = () => {
  setSelectedId(null);
  localStorage.removeItem("connectnow_selected_conversation");

  authService.logout();
  navigate("/login", { replace: true });
};

  return (
    <motion.div
      className="chat-dashboard"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
    >
      {/* NAVIGATION RAIL */}
      <aside className="chat-nav-rail">
        <div className="rail-brand">
          <div className="rail-brand-icon">
            <MessageCircle size={23} />
          </div>
        </div>

        <div className="rail-navigation">
  <button
    className={`rail-button ${
      activeNav === "messages" ? "rail-active" : ""
    }`}
    onClick={() => {
  setActiveNav("messages");
  setMobileSidebarOpen(true);
}}
    title="Messages"
  >
    <MessageCircle size={21} />

    {totalUnread > 0 && (
      <span className="rail-notification" />
    )}
  </button>

  {/* STARRED MESSAGES */}
  <button
    className={`rail-button ${
      activeNav === "starred" ? "rail-active" : ""
    }`}
    onClick={() => setActiveNav("starred")}
    title="Starred messages"
  >
    <Bookmark size={21} />
  </button>

          <button
            className={`rail-button ${
              activeNav === "contacts" ? "rail-active" : ""
            }`}
            onClick={() => setActiveNav("contacts")}
            title="Contacts"
          >
            <Users size={21} />
          </button>

          <button
            className={`rail-button ${
              activeNav === "settings" ? "rail-active" : ""
            }`}
            onClick={() => setActiveNav("settings")}
            title="Settings"
          >
            <Settings size={21} />
          </button>
        </div>

        <div className="rail-bottom">
          <button
            className="rail-button"
            onClick={() => {
              const next =
                document.documentElement.getAttribute(
                  "data-theme"
                ) === "dark"
                  ? "light"
                  : "dark";

              document.documentElement.setAttribute(
                "data-theme",
                next
              );

              localStorage.setItem("syncora-theme", next);
              setSelectedTheme(next);
            }}
            title="Toggle theme"
          >
            <Moon size={20} />
          </button>

          <button
  className="rail-profile"
  title="My profile"
  onClick={() => setShowProfile(true)}
>
  {profileImageUrl ? (
  <img
    src={profileImageUrl}
    alt="My profile"
  />
) : (
  getInitials(currentUser?.username || "S")
)}
</button>

          <button
            className="rail-button logout-button"
            onClick={handleLogout}
            title="Sign out"
          >
            <LogOut size={19} />
          </button>
        </div>
      </aside>

      {/* MOBILE SIDEBAR OVERLAY */}
      <AnimatePresence>
        {mobileSidebarOpen && (
          <motion.div
            className="mobile-sidebar-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* CONVERSATION SIDEBAR */}
      <aside
        className={`conversation-sidebar ${
          mobileSidebarOpen ? "mobile-sidebar-open" : ""
        }`}
      >
        <div className="conversation-sidebar-header">
          <div>
            <span className="sidebar-eyebrow">
              YOUR WORKSPACE
            </span>
            <h1>Messages</h1>
          </div>

          <button
            className="icon-button new-chat-button"
            title="New conversation"
            onClick={() => {
  setNewGroupName("");
  setNewGroupDescription("");
  setSelectedCreateGroupUsers([]);
  setCreateGroupError("");
  setShowCreateGroupModal(true);
  loadCreateGroupUsers();
}}
          >
            <Plus size={20} />
          </button>
        </div>

        <div className="conversation-search">
          <Search size={17} />

          <input
            type="text"
            placeholder="Search conversations..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <span className="search-shortcut">⌘ K</span>
        </div>

        <div className="conversation-section-heading">
          <span>ALL MESSAGES</span>
          <span className="conversation-count">
  {totalUnread}
</span>
        </div>

        <div className="conversation-list">
          {filteredConversations.length > 0 ? (
            filteredConversations.map((person) => (
              <motion.button
                layout
                key={person.id}
                className={`conversation-item ${
                  selectedId === person.id
                    ? "conversation-selected"
                    : ""
                }`}
                onClick={() => selectConversation(person.id)}
                whileTap={{ scale: 0.98 }}
              >
                <Avatar
  person={{
    ...person,
    profileImage: conversationAvatarUrls[person.id] || "",
  }}
/>

                <div className="conversation-details">
                  <div className="conversation-topline">
                    <span className="conversation-name">
                      {person.name}
                    </span>
                    <span className="conversation-time">
                      {person.time}
                    </span>
                  </div>

                  <div className="conversation-bottomline">
                    <span className="conversation-preview">
                      {person.preview}
                    </span>

                    {person.unread > 0 && (
                      <span className="unread-badge">
                        {person.unread}
                      </span>
                    )}
                  </div>
                </div>
              </motion.button>
            ))
          ) : (
            <div className="empty-search">
              <Search size={23} />
              <p>No conversations found</p>
            </div>
          )}
        </div>

        <div className="sidebar-footer">
  <div className="sidebar-footer-indicator" />
  <span>Syncore workspace</span>

  <WorkspaceMenu
  disabled={
    !currentConversation ||
    currentConversation.type !== "GROUP"
  }
  onManageMembers={() => {
    if (!currentConversation) return;

    setGroupActionError("");
    setShowManageMembersModal(true);
    loadGroupMembers(currentConversation.id);
  }}
  onInviteMembers={() => {
    setSelectedUserIds([]);
    setGroupActionError("");
    setGroupActionSuccess("");
    setShowInfo(false);
    setShowAddMembers(false);
    setShowInviteMembersModal(true);
    loadAvailableUsers();
  }}

  onEditWorkspace={() => {
  if (!currentConversation) return;

  setGroupNameInput(currentConversation.name || "");
  setGroupDescriptionInput(currentConversation.description || "");
  setGroupActionError("");
  setShowEditGroup(true);
}}

  onCopyInviteLink={async () => {
  if (!currentConversation) return;

  try {
    const response = await api.post(
      `/conversations/${currentConversation.id}/invite-link`
    );

    await navigator.clipboard.writeText(
      response.data.inviteUrl
    );

    alert("Group invitation link copied successfully!");
  } catch (error) {
    console.error("Failed to copy invite link:", error);

    alert(
      error.response?.data?.message ||
      "Unable to generate invitation link."
    );
  }
}}

onLeaveWorkspace={() => setShowLeaveWorkspaceConfirm(true)}
/>
</div>
      </aside>

      {/* MAIN CHAT WINDOW */}
      <main className="chat-main">

{incomingCall && (
    <div className="incoming-call-overlay">
        <div className="incoming-call-card">

            <div className="incoming-call-brand">
                <span className="incoming-call-brand-icon">S</span>
                <span>Syncore</span>
            </div>

            <div className="incoming-call-content">

                <div className="incoming-call-avatar">
    {incomingCallerImageUrl ? (
        <img
            src={incomingCallerImageUrl}
            alt={incomingCall.callerName || "Caller"}
        />
    ) : (
        <span>
            {(incomingCall.callerName || incomingCall.senderUsername || "U")
                .charAt(0)
                .toUpperCase()}
        </span>
    )}
</div>

                <span className="incoming-call-label">
                    INCOMING {incomingCall.callType === "VIDEO" ? "VIDEO" : "VOICE"} CALL
                </span>

                <h2>
                    {incomingCall.callerName ||
                    incomingCall.senderUsername ||
                    "Unknown caller"}
                </h2>

                <p>
                  Incoming {incomingCall.callType === "VIDEO" ? "video" : "voice"} call
                </p>

                <div className="incoming-call-actions">
                    <button
                        type="button"
                        className="incoming-reject-button"
                        onClick={rejectIncomingCall}
                    >
                        <span>✕</span>
                        <span>Decline</span>
                    </button>

                    <button
                        type="button"
                        className="incoming-accept-button"
                        onClick={acceptIncomingCall}
                    >
                        <span>✓</span>
                        <span>Accept</span>
                    </button>
                </div>

            </div>
        </div>
    </div>
)}



{callStatus !== "IDLE" && callStatus !== "RINGING" && (
    <div className="active-call-overlay">
        <div className="active-call-screen">

            {/* CALL HEADER */}
            <div className="active-call-header">
                <div className="active-call-brand">
                    <span className="active-call-brand-icon">S</span>
                    <span>Syncore</span>
                </div>

                <div className={`active-call-status status-${callStatus.toLowerCase()}`}>
                    <span className="call-status-dot"></span>
                    {callStatus === "CALLING"
                        ? "Ringing..."
                        : callStatus === "CONNECTING"
                        ? "Connecting..."
                        : "Connected"}
                </div>
            </div>

            {/* VIDEO CALL */}
            {activeCallRef.current?.callType === "VIDEO" ? (
                <div className="video-call-stage">
                  <AnimatePresence>
    {isRemoteScreenSharing && (
        <motion.div
            className="screen-sharing-indicator"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
        >
            <MonitorUp size={18} />
            <span>
                {otherParticipant?.username ||
                    otherParticipant?.name ||
                    "Other participant"} is sharing their screen
            </span>
        </motion.div>
    )}
</AnimatePresence>

                    <video
    ref={mainCallVideoRef}
    autoPlay
    playsInline
    className={`remote-call-video ${
        isScreenSharing || isRemoteScreenSharing
            ? "screen-share-active"
            : ""
    }`}
/>

                   <AnimatePresence>
    {!isScreenSharing && !isRemoteScreenSharing &&
    remoteCallStream && !isRemoteCameraEnabled && (
        <motion.div
            className="camera-off-placeholder remote-camera-off-placeholder"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.92 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
        >
            <div className="remote-camera-off-avatar">
                {conversationAvatarUrls[currentConversation?.id] ? (
                    <img
                        src={conversationAvatarUrls[currentConversation.id]}
                        alt={otherParticipant?.username || "Participant"}
                    />
                ) : (
                    (otherParticipant?.username || otherParticipant?.name || "U")
                        .charAt(0).toUpperCase()
                )}
            </div>

            <h2>
                {otherParticipant?.username ||
                    otherParticipant?.name ||
                    "Other participant"}
            </h2>

            <div className="remote-camera-off-status">
                <VideoOff size={20} />
                <span>Camera off</span>
            </div>
        </motion.div>
    )}
</AnimatePresence>

                    {!remoteCallStream && (
                        <div className="video-call-placeholder">
                            <div className="voice-call-avatar">
    {conversationAvatarUrls[currentConversation?.id] ? (
        <img
            src={conversationAvatarUrls[currentConversation.id]}
            alt={otherParticipant?.username || "Participant"}
        />
    ) : (
        (otherParticipant?.username || otherParticipant?.name || "U")
            .charAt(0).toUpperCase()
    )}
</div>
                            <h2>{otherParticipant?.username || otherParticipant?.name || "Other participant"}</h2>
                            <p>Waiting for video...</p>
                        </div>
                    )}

                    <div className="local-video-preview">
                        <video
    key={cameraPreviewKey}
    ref={localCameraVideoRef}
    autoPlay
    playsInline
    muted
/>
                       <AnimatePresence>
    {!isCameraEnabled && (
        <motion.div
            className="camera-off-placeholder local-camera-off-placeholder"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
        >
            <div className="local-camera-off-avatar">
                {profileImageUrl ? (
                    <img
                        src={profileImageUrl}
                        alt={currentUser?.username || "You"}
                    />
                ) : (
                    (currentUser?.username || "S")
                        .charAt(0).toUpperCase()
                )}
            </div>

            <h3>{currentUser?.username || "You"}</h3>

            <div className="local-camera-off-status">
                <VideoOff size={18} />
                <span>Camera off</span>
            </div>
        </motion.div>
    )}
</AnimatePresence>
                        <span>You</span>
                    </div>
                    {(isScreenSharing ||
    isRemoteScreenSharing ||
    isPictureInPicture) && (
    <div className="remote-camera-preview">
    <video
    autoPlay
    playsInline
    muted
    ref={(element) => {
        if (element && remoteCameraStream) {
            if (element.srcObject !== remoteCameraStream) {
                element.srcObject = remoteCameraStream;
            }

            element.play().catch((error) => {
                console.warn("Remote camera preview playback failed:", error);
            });
        }
    }}
/>

    {!isRemoteCameraEnabled && (
        <div className="camera-off-placeholder">
            <div className="remote-camera-off-avatar">
                {conversationAvatarUrls[currentConversation?.id] ? (
                    <img
                        src={conversationAvatarUrls[currentConversation.id]}
                        alt="Participant"
                    />
                ) : (
                    (otherParticipant?.username ||
                        otherParticipant?.name || "U")
                        .charAt(0).toUpperCase()
                )}
            </div>
            <span>Camera off</span>
        </div>
    )}

    <span>
        {otherParticipant?.username ||
            otherParticipant?.name ||
            "Other participant"}
    </span>
</div>
)}
                </div>
            ) : (
                /* VOICE CALL */
                <div className="voice-call-stage">
               <audio
    autoPlay
    playsInline
    muted={!isSpeakerEnabled}
    ref={(element) => {
        remoteAudioRef.current = element;

        if (
            element &&
            remoteCallStream &&
            element.srcObject !== remoteCallStream
        ) {
            element.srcObject = remoteCallStream;

            element.play().catch((error) => {
                console.error("Remote audio playback failed:", error);
            });
        }
    }}
/>
                    <div className="voice-call-glow">
                        <div className="video-placeholder-avatar">
    {conversationAvatarUrls[currentConversation?.id] ? (
        <img
            src={conversationAvatarUrls[currentConversation.id]}
            alt={otherParticipant?.username || "Participant"}
        />
    ) : (
        (otherParticipant?.username || otherParticipant?.name || "U")
            .charAt(0).toUpperCase()
    )}
</div>
                    </div>

                    <h2>{otherParticipant?.username || otherParticipant?.name || "Other participant"}</h2>
                    <p>
                        {callStatus === "CALLING"
                            ? "Calling..."
                            : callStatus === "CONNECTING"
                            ? "Connecting your call..."
                            : "You're on a voice call"}
                    </p>
                </div>
            )}

            {/* CALL CONTROLS */}
            <div className="active-call-controls">
            <div className="call-control-item">
    <button
        type="button"
        className={`call-control-button ${isMicrophoneEnabled ? "call-mic-button" : "call-mic-muted"}`}
        onClick={toggleMicrophone}
        title={isMicrophoneEnabled ? "Mute microphone" : "Unmute microphone"}
        aria-label={isMicrophoneEnabled ? "Mute microphone" : "Unmute microphone"}
    >
        {isMicrophoneEnabled ? <Mic size={22} /> : <MicOff size={22} />}
    </button>
    <span className="call-control-label">
        {isMicrophoneEnabled ? "Mute" : "Unmute"}
    </span>
</div>
{/* SPEAKER MUTE / UNMUTE */}
<div className="call-control-item">
    <button
        type="button"
        className={`call-control-button ${isSpeakerEnabled ? "call-mic-button" : "call-mic-muted"}`}
        onClick={toggleSpeaker}
        title={isSpeakerEnabled ? "Mute speaker" : "Unmute speaker"}
        aria-label={isSpeakerEnabled ? "Mute speaker" : "Unmute speaker"}
    >
        {isSpeakerEnabled ? <Volume2 size={22} /> : <VolumeX size={22} />}
    </button>

    <span className="call-control-label">
        {isSpeakerEnabled ? "Speaker" : "Speaker Off"}
    </span>
</div>

{activeCallRef.current?.callType === "VIDEO" && (
  <>
    <div className="call-control-item">
        <button
            type="button"
            className={`call-control-button ${
                isCameraEnabled ? "call-mic-button" : "call-mic-muted"
            }`}
            onClick={toggleCamera}
            title={isCameraEnabled ? "Turn camera off" : "Turn camera on"}
            aria-label={isCameraEnabled ? "Turn camera off" : "Turn camera on"}
        >
            {isCameraEnabled ? <Video size={22} /> : <VideoOff size={22} />}
        </button>

        <span className="call-control-label">
            {isCameraEnabled ? "Camera" : "Camera Off"}
        </span>
    </div>
    <div className="call-control-item">
    <button
        type="button"
        className={`call-control-button ${
            isScreenSharing ? "call-mic-muted" : "call-mic-button"
        }`}
        onClick={toggleScreenSharing}
        title={isScreenSharing ? "Stop sharing" : "Share screen"}
        aria-label={isScreenSharing ? "Stop sharing" : "Share screen"}
    >
        <MonitorUp size={22} />
    </button>

    <span className="call-control-label">
        {isScreenSharing ? "Stop Sharing" : "Share Screen"}
    </span>
</div>
    <div className="call-control-item">
    <button
        type="button"
        className="call-control-button call-mic-button"
        onClick={switchCamera}
        disabled={isSwitchingCamera}
        title="Switch camera"
        aria-label="Switch camera"
    >
        <RefreshCw size={22} />
    </button>

    <span className="call-control-label">
        {isSwitchingCamera ? "Switching..." : "Switch"}
    </span>
</div>
</>
)}
                    {/* END CALL */}
<div className="call-control-item">
    <button
        type="button"
        className="call-control-button call-end-button"
        onClick={endActiveCall}
        title="End call"
        aria-label="End call"
    >
        <span>✕</span>
    </button>
    <span className="call-control-label">End call</span>
</div>
            </div>

        </div>
    </div>
)}
        {isLoading ? (
          <div className="no-conversation">
            <MessageCircle size={48} />
            <h2>Loading your workspace...</h2>
            <p>Syncore is fetching your conversations.</p>
          </div>
        ) : loadError && conversations.length === 0 ? (
          <div className="no-conversation">
            <MessageCircle size={48} />
            <h2>Unable to load conversations</h2>
            <p>{loadError}</p>
          </div>
          ) : activeNav === "contacts-old" ? (
  <div className="contacts-panel">
    <header className="chat-header">
      <div className="contacts-header">
  <button
    className="contacts-back-btn"
    onClick={() => setActiveNav("messages")}
    title="Back to Messages"
  >
    <ArrowLeft size={20} />
  </button>

  <Users size={22} />

  <div>
    <h2>Contacts</h2>
    <p>{contacts.length} registered users</p>
  </div>
</div>
    </header>

    <div className="contacts-content">
      <div className="contacts-search">
        <Search size={18} />
        <input
          type="text"
          placeholder="Search by username or email..."
          value={contactSearch}
          onChange={(event) => setContactSearch(event.target.value)}
        />
      </div>

      <div className="contacts-list">
        {filteredContacts.map((contact) => (
          <button
  type="button"
  className="contact-card"
  onClick={() => handleSelectContact(contact)}
>
            <div className="contact-avatar">
              {getInitials(contact.username)}
            </div>

            <div className="contact-card-info">
              <strong>{contact.username}</strong>
              <span>{contact.email}</span>
            </div>

            <span className={contact.online ? "presence-online" : "presence-offline"} />
          </button>
        ))}

        {filteredContacts.length === 0 && (
          <p className="contacts-empty">No contacts found.</p>
        )}
      </div>
    </div>
  </div>
        ) : activeNav === "starred" ? (
  <div className="starred-messages-panel">
    <header className="chat-header">
      <div className="chat-header-person">
        <Bookmark size={22} />
        <div>
          <h2>Starred Messages</h2>
          <span className="chat-presence">
            Your saved messages
          </span>
        </div>
      </div>
    </header>

    <div className="starred-messages-list">
      {starredMessages.length > 0 ? (
        starredMessages.map((item) => (
          <div
            key={item.id}
            className="starred-message-item"
          >
            <div>
              <strong>{item.senderUsername}</strong>
              <p>{item.content}</p>
            </div>

            <button
              type="button"
              title="Unstar message"
              onClick={() => handleToggleStar(item.messageId)}
            >
              <Bookmark size={18} />
            </button>
          </div>
        ))
      ) : (
        <div className="no-conversation">
          <Bookmark size={40} />
          <h2>No starred messages yet</h2>
          <p>Messages you bookmark will appear here.</p>
        </div>
      )}
    </div>
  </div>
) : activeNav === "contacts" ? (
  <div className="contacts-panel">
    <header className="chat-header">
      <div className="contacts-header">
  <button
    type="button"
    className="contacts-back-btn"
    onClick={() => {
      setSelectedContact(null);
      setActiveNav("messages");
    }}
    title="Back to Messages"
  >
    <ArrowLeft size={20} />
  </button>

  <Users size={22} />

  <div>
    <h2>Contacts</h2>
    <span className="chat-presence">
      {contacts.length} registered users
    </span>
  </div>
</div>
    </header>

    {!selectedContact && (
  <div className="contacts-content">
      <input
        type="text"
        placeholder="Search contacts by name or email..."
        value={contactSearch}
        onChange={(event) => setContactSearch(event.target.value)}
      />

      <div className="contacts-list">
        {filteredContactUsers.length > 0 ? (
          filteredContactUsers.map((contact) => (
            <button
  key={contact.id}
  type="button"
  className={`contact-item ${
    selectedContact?.id === contact.id ? "contact-item-active" : ""
  }`}
  onClick={() => handleSelectContact(contact)}
>
              <div className="contact-avatar">
                {getInitials(contact.username || "U")}
              </div>

              <div className="contact-item-info">
                <strong>{contact.username}</strong>
                <span>{contact.email}</span>
              </div>

              <span
                className={
                  contact.online
                    ? "presence-online"
                    : "presence-offline"
                }
              />
            </button>
          ))
        ) : (
          <p>No contacts found.</p>
        )}
      </div>
    </div>
    )}
    {/* SELECTED CONTACT PROFILE */}
{selectedContact && (
  <div className="contact-profile-panel">
    <button
  type="button"
  className="contact-profile-close"
  onClick={() => setSelectedContact(null)}
  aria-label="Close contact profile"
  title="Close profile"
>
  ×
</button>
    <div className="contact-profile-avatar">
      {contactProfileImageUrl ? (
        <img
          src={contactProfileImageUrl}
          alt={selectedContact.username}
        />
      ) : (
        getInitials(selectedContact.username || "U")
      )}
    </div>

    <h2>{selectedContact.username}</h2>

    <p className="contact-profile-status">
      {selectedContact.online ? "Online" : "Offline"}
    </p>

    <button
  type="button"
  className="contact-message-button"
  onClick={() => handleStartChat(selectedContact)}
>
  <MessageCircle size={18} />
  Message
</button>

    <div className="contact-profile-details">
      <div>
        <strong>Username</strong>
        <span>{selectedContact.username || "Not available"}</span>
      </div>

      <div>
        <strong>Email</strong>
        <span>{selectedContact.email || "Not available"}</span>
      </div>

      <div>
        <strong>Last seen</strong>
        <span>
          {selectedContact.online
            ? "Currently online"
            : selectedContact.lastSeen
              ? new Date(selectedContact.lastSeen).toLocaleString()
              : "Not available"}
        </span>
      </div>

      <div>
        <strong>Account created</strong>
        <span>
          {selectedContact.createdAt
            ? new Date(selectedContact.createdAt).toLocaleDateString()
            : "Not available"}
        </span>
      </div>
    </div>
  </div>
)}
  </div>
) : activeNav === "settings" ? (
  <div className="settings-panel">
    <header className="chat-header">
      <div className="chat-header-person">
        <Settings size={22} />
        <div>
          <h2>Settings</h2>
          <span className="chat-presence">
            Manage your Syncore preferences
          </span>
        </div>
      </div>
    </header>

    <div className="settings-content">
      <div className="settings-sidebar">
        {[
          { id: "account", label: "Account" },
          { id: "appearance", label: "Appearance" },
          { id: "privacy", label: "Privacy" },
          { id: "notifications", label: "Notifications" },
          { id: "chat", label: "Chat Settings" },
          { id: "about", label: "About Syncore" },
        ].map((section) => (
          <button
            key={section.id}
            type="button"
            className={
              activeSettingsSection === section.id
                ? "settings-nav-item settings-nav-active"
                : "settings-nav-item"
            }
            onClick={() => setActiveSettingsSection(section.id)}
          >
            {section.label}
          </button>
        ))}
      </div>

      <div className="settings-main">
        <h2>
          {activeSettingsSection === "account" && "Account Settings"}
          {activeSettingsSection === "appearance" && "Appearance"}
          {activeSettingsSection === "privacy" && "Privacy"}
          {activeSettingsSection === "notifications" && "Notifications"}
          {activeSettingsSection === "chat" && "Chat Settings"}
          {activeSettingsSection === "about" && "About Syncore"}
        </h2>

        <p>
          {activeSettingsSection === "account" &&
            "Manage your account information and profile."}
          {activeSettingsSection === "appearance" &&
            "Customize how Syncore looks."}
          {activeSettingsSection === "privacy" &&
            "Manage your privacy preferences."}
          {activeSettingsSection === "notifications" &&
            "Control your notification preferences."}
          {activeSettingsSection === "chat" &&
            "Customize your messaging experience."}
          {activeSettingsSection === "about" &&
            "Learn more about Syncore."}
        </p>

{activeSettingsSection === "account" && (
  <div className="settings-account-card">

    <div className="settings-account-profile">
      <div className="settings-account-avatar">
        {profileImageUrl ? (
          <img
            src={profileImageUrl}
            alt="Profile"
          />
        ) : (
          getInitials(currentUser?.username || "User")
        )}
      </div>

      <div className="settings-account-identity">
        <h3>{currentUser?.username || "User"}</h3>
        <p>{currentUser?.email || "Email unavailable"}</p>
      </div>
    </div>

    <div className="settings-account-details">
      <div className="settings-account-detail">
        <span>Username</span>
        <strong>{currentUser?.username || "Unavailable"}</strong>
      </div>

      <div className="settings-account-detail">
        <span>Email address</span>
        <strong>{currentUser?.email || "Unavailable"}</strong>
      </div>

      <div className="settings-account-detail">
        <span>Account status</span>
        <strong>
          {currentUser?.online ? "Online" : "Offline"}
        </strong>
      </div>

      <div className="settings-account-detail">
        <span>Member since</span>
        <strong>
          {currentUser?.createdAt
            ? new Date(currentUser.createdAt).toLocaleDateString()
            : "Unavailable"}
        </strong>
      </div>
    </div>

    <button
      type="button"
      className="settings-account-edit"
      onClick={() => setShowProfile(true)}
    >
      Edit Profile
    </button>

  </div>
)}

{activeSettingsSection === "appearance" && (
  <div className="settings-appearance-card">

    <h3>Choose your theme</h3>
    <p>Select the appearance you prefer for Syncore.</p>

    <div className="settings-theme-options">

      <button
        type="button"
        className={`settings-theme-option ${
          selectedTheme === "light" ? "selected" : ""
        }`}
        onClick={() => {
          document.documentElement.setAttribute(
            "data-theme",
            "light"
          );
          localStorage.setItem("syncora-theme", "light");
          setSelectedTheme("light");
        }}
      >
        <div className="theme-preview theme-preview-light">
          <div className="theme-preview-sidebar" />
          <div className="theme-preview-content">
            <div />
            <div />
            <div />
          </div>
        </div>

        <span>Light Mode</span>
        {selectedTheme === "light" && (
          <strong>✓ Selected</strong>
        )}
      </button>

      <button
        type="button"
        className={`settings-theme-option ${
          selectedTheme === "dark" ? "selected" : ""
        }`}
        onClick={() => {
          document.documentElement.setAttribute(
            "data-theme",
            "dark"
          );
          localStorage.setItem("syncora-theme", "dark");
          setSelectedTheme("dark");
        }}
      >
        <div className="theme-preview theme-preview-dark">
          <div className="theme-preview-sidebar" />
          <div className="theme-preview-content">
            <div />
            <div />
            <div />
          </div>
        </div>

        <span>Dark Mode</span>
        {selectedTheme === "dark" && (
          <strong>✓ Selected</strong>
        )}
      </button>

    </div>
  </div>
)}


{activeSettingsSection === "privacy" && (
  <div className="settings-privacy-card">

    <h3>Privacy preferences</h3>
    <p>Choose what other Syncore users can see about you.</p>

    <div className="settings-privacy-item">
      <div className="settings-privacy-info">
        <strong>Profile visibility</strong>
        <span>Choose who can view your profile.</span>
      </div>

      <select
        value={privacySettings.profileVisibility}
        onChange={(e) =>
          updatePrivacySetting("profileVisibility", e.target.value)
        }
      >
        <option value="everyone">Everyone</option>
        <option value="contacts">My Contacts</option>
        <option value="nobody">Nobody</option>
      </select>
    </div>

    <div className="settings-privacy-item">
      <div className="settings-privacy-info">
        <strong>Online status</strong>
        <span>Allow others to see when you're online.</span>
      </div>

      <button
        type="button"
        className={`settings-toggle ${
          privacySettings.showOnlineStatus ? "active" : ""
        }`}
        aria-label="Toggle online status visibility"
        aria-pressed={privacySettings.showOnlineStatus}
        onClick={() =>
          updatePrivacySetting(
            "showOnlineStatus",
            !privacySettings.showOnlineStatus
          )
        }
      />
    </div>

    <div className="settings-privacy-item">
      <div className="settings-privacy-info">
        <strong>Last seen</strong>
        <span>Allow others to see your last active time.</span>
      </div>

      <button
        type="button"
        className={`settings-toggle ${
          privacySettings.showLastSeen ? "active" : ""
        }`}
        aria-label="Toggle last seen visibility"
        aria-pressed={privacySettings.showLastSeen}
        onClick={() =>
          updatePrivacySetting(
            "showLastSeen",
            !privacySettings.showLastSeen
          )
        }
      />
    </div>

    <div className="settings-privacy-item">
      <div className="settings-privacy-info">
        <strong>Read receipts</strong>
        <span>Allow others to see when you've read their messages.</span>
      </div>

      <button
        type="button"
        className={`settings-toggle ${
          privacySettings.readReceipts ? "active" : ""
        }`}
        aria-label="Toggle read receipts"
        aria-pressed={privacySettings.readReceipts}
        onClick={() =>
          updatePrivacySetting(
            "readReceipts",
            !privacySettings.readReceipts
          )
        }
      />
    </div>

    <p className="settings-privacy-note">
      Your preferences are saved automatically on this device.
    </p>

  </div>
)}

{activeSettingsSection === "notifications" && (
  <div className="settings-notifications-card">
    <div className="settings-notifications-header">
      <h3>Your notifications</h3>

      {unreadNotificationCount > 0 && (
        <button
          type="button"
          onClick={handleMarkAllNotificationsAsRead}
        >
          Mark all as read
        </button>
      )}
    </div>

    {notificationsLoading ? (
      <p>Loading notifications...</p>
    ) : notifications.length === 0 ? (
      <p>No notifications yet.</p>
    ) : (
      <div className="settings-notifications-list">
        {notifications.map((notification) => (
          <div
            key={notification.id}
            className={`settings-notification-item ${
              notification.read ? "read" : "unread"
            }`}
          >
            <div className="settings-notification-info">
              <div className="settings-notification-title">
  <strong>{notification.type}</strong>

  {!notification.read && (
    <span className="notification-unread-badge">New</span>
  )}
</div>
              <p>{notification.content}</p>

              <small>
                {new Date(notification.createdAt).toLocaleString()}
              </small>
            </div>

            <div className="settings-notification-actions">
              {!notification.read && (
                <button
                  type="button"
                  onClick={() =>
                    handleMarkNotificationAsRead(notification.id)
                  }
                >
                  Mark as read
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  handleDeleteNotification(notification.id)
                }
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    )}
  </div>
)}

{activeSettingsSection === "chat" && (
  <div className="settings-privacy-card">

    <div className="settings-privacy-item">
      <div className="settings-privacy-info">
        <h4>Message Timestamps</h4>
        <p>Show the time when each message was sent.</p>
      </div>

      <button
        type="button"
        className={`settings-toggle ${
          chatSettings.showTimestamps ? "active" : ""
        }`}
        aria-pressed={chatSettings.showTimestamps}
        onClick={() =>
          updateChatSetting(
            "showTimestamps",
            !chatSettings.showTimestamps
          )
        }
      >
        <span />
      </button>
    </div>

    <div className="settings-privacy-item">
      <div className="settings-privacy-info">
        <h4>Compact Messages</h4>
        <p>Reduce spacing between messages for a cleaner view.</p>
      </div>

      <button
        type="button"
        className={`settings-toggle ${
          chatSettings.compactMode ? "active" : ""
        }`}
        aria-pressed={chatSettings.compactMode}
        onClick={() =>
          updateChatSetting(
            "compactMode",
            !chatSettings.compactMode
          )
        }
      >
        <span />
      </button>
    </div>

    <div className="settings-privacy-item">
      <div className="settings-privacy-info">
        <h4>Link Previews</h4>
        <p>Allow previews when links are shared in conversations.</p>
      </div>

      <button
        type="button"
        className={`settings-toggle ${
          chatSettings.linkPreviews ? "active" : ""
        }`}
        aria-pressed={chatSettings.linkPreviews}
        onClick={() =>
          updateChatSetting(
            "linkPreviews",
            !chatSettings.linkPreviews
          )
        }
      >
        <span />
      </button>
    </div>

    <p className="settings-privacy-note">
      Your chat preferences are saved automatically on this device.
    </p>

  </div>
)}


{activeSettingsSection === "about" && (
  <div className="settings-about">

    <div className="settings-about-hero">
      <div className="settings-about-logo">
        <MessageCircle size={34} />
      </div>

      <span className="settings-about-eyebrow">
        CONNECT • COMMUNICATE • COLLABORATE
      </span>

      <h2>Meet Syncore</h2>

      <p>
        Meaningful conversations, made simple.
        A modern messaging experience designed
        to bring people together.
      </p>

      <span className="settings-about-version">
        Version 1.0.0
      </span>
    </div>

    <div className="settings-about-section">
      <h3>About Syncore</h3>
      <p>
        Syncore is a modern communication platform
        built to make conversations easier, faster,
        and more meaningful. Connect with people,
        share moments, and stay in touch.
      </p>
    </div>

    <div className="settings-about-section">
      <h3>What you can do with Syncore</h3>

      <div className="settings-about-features">

        <div className="settings-about-feature">
          <MessageCircle />
          <div>
            <h4>Real-time messaging</h4>
            <p>Stay connected through conversations.</p>
          </div>
        </div>

        <div className="settings-about-feature">
          <Users />
          <div>
            <h4>Group conversations</h4>
            <p>Bring communities together.</p>
          </div>
        </div>

        <div className="settings-about-feature">
          <ShieldCheck />
          <div>
            <h4>Privacy controls</h4>
            <p>Manage your privacy preferences.</p>
          </div>
        </div>

        <div className="settings-about-feature">
          <Paperclip />
          <div>
            <h4>Media sharing</h4>
            <p>Share files and images with ease.</p>
          </div>
        </div>

      </div>
    </div>

    <div className="settings-about-footer">
      <span>Made for meaningful connections.</span>
      <span>Syncore © 2026</span>
    </div>

  </div>
)}



      </div>
    </div>
  </div>
) : currentConversation ? (
          <>
            {/* CHAT HEADER */}
            <header className="chat-header">
              <div className="chat-header-person">
                <button
                  className="mobile-back-button"
                  onClick={() => setMobileSidebarOpen(true)}
                  title="Back to conversations"
                >
                  <ArrowLeft size={19} />
                </button>

                <Avatar
  person={{
    ...currentConversation,
    profileImage:
      conversationAvatarUrls[currentConversation.id] || "",
  }}
/>

                <div>
                  <h2>{currentConversation.name}</h2>

                  <span className="chat-presence">
                    <span
                      className={
                        currentConversation.online
                          ? "presence-online"
                          : "presence-offline"
                      }
                    />

                    {typingUsers.length > 0
                      ? typingUsers.length === 1
                        ? `${typingUsers[0].username} is typing...`
                        : "Several people are typing..."
                      : currentPresenceText}
                  </span>
                </div>
              </div>

              <div className="chat-header-actions">
  <button
    className="icon-button"
    title="Voice call"
    onClick={() => startCall("VOICE")}
    disabled={callStatus !== "IDLE"}
  >
    <Phone size={19} />
  </button>

  <button
    className="icon-button"
    title="Video call"
    onClick={() => startCall("VIDEO")}
    disabled={callStatus !== "IDLE"}
  >
    <Video size={20} />
  </button>

<button
  className={`icon-button ${
    showMessageSearch ? "icon-button-active" : ""
  }`}
  title="Search messages"
  onClick={() => {
    setShowMessageSearch((previous) => !previous);
    setMessageSearch("");
    setMessageSearchResults([]);
    setMessageSearchError("");
  }}
>
  <Search size={19} />
</button>

<div className="header-divider" />

                <button
                  className={`icon-button ${
                    showInfo ? "icon-button-active" : ""
                  }`}
                  title="Conversation information"
                  onClick={() => setShowInfo(!showInfo)}
                >
                  <Info size={19} />
                </button>

                <button
                ref={moreOptionsButtonRef}
  className={`icon-button ${
    showMoreOptions ? "icon-button-active" : ""
  }`}
  title="More options"
  onClick={() => setShowMoreOptions((previous) => !previous)}
>
  <MoreHorizontal size={21} />
</button>
              </div>
            </header>
{/* CHAT HEADER MORE OPTIONS */}
{showMoreOptions && (
  <div
    className="chat-more-options"
    ref={moreOptionsMenuRef}
  >
    <button
  type="button"
  onClick={() => {
    setShowMoreOptions(false);
    setShowInfo(true);
  }}
>
  <Info size={17} />
  <span>Conversation Details</span>
</button>

    <button
  type="button"
  onClick={() => {
    setShowMoreOptions(false);
    setShowMessageSearch(true);
  }}
>
  <Search size={17} />
  <span>Search Messages</span>
</button>

    <div className="chat-more-options-divider" />

    <button
  type="button"
  onClick={() => {
    setShowMoreOptions(false);
    setSelectedId(null);
    setActiveNav("starred");
  }}
>
  <Bookmark size={17} />
  <span>Starred Messages</span>
</button>

    <button
  type="button"
  onClick={handleExportChat}
>
  <Download size={17} />
  <span>Export Chat</span>
</button>

    <div className="chat-more-options-divider" />

    {currentConversation?.isGroup && (
      <button type="button" className="danger">
        <LogOut size={17} />
        <span>Leave Group</span>
      </button>
    )}

    <button
  type="button"
  className="danger"
  onClick={() => {
    setShowMoreOptions(false);
    setShowClearConversationConfirm(true);
  }}
>
  <Trash2 size={17} />
  <span>Clear Conversation</span>
</button>
  </div>
)}


{showMessageSearch && (
  <div className="message-search-panel">
    <form
      className="message-search-form"
      onSubmit={handleMessageSearch}
    >
      <Search size={18} />

      <input
        type="text"
        placeholder="Search messages in this conversation..."
        value={messageSearch}
        onChange={(e) => setMessageSearch(e.target.value)}
        autoFocus
      />

      <button
        type="submit"
        disabled={!messageSearch.trim() || isSearchingMessages}
      >
        {isSearchingMessages ? "Searching..." : "Search"}
      </button>

      <button
        type="button"
        title="Close search"
        onClick={() => setShowMessageSearch(false)}
      >
        <X size={18} />
      </button>
    </form>

    {messageSearchError && (
      <p className="message-search-error">
        {messageSearchError}
      </p>
    )}

    {messageSearchResults.length > 0 && (
      <div className="message-search-results">
        {messageSearchResults.map((result) => (
          <div
  className="message-search-result"
  key={result.id}
  role="button"
  tabIndex={0}
  onClick={() => {
    setHistoryFilter("all");
    messageRefs.current[result.id]?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }}
  onKeyDown={(e) => {
    if (e.key === "Enter") {
      setHistoryFilter("all");
      messageRefs.current[result.id]?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }}
>
            <div className="message-search-result-meta">
              <strong>{result.senderUsername || "User"}</strong>
              <span>{formatTime(result.createdAt)}</span>
            </div>

            <p>{result.content}</p>
          </div>
        ))}
      </div>
    )}

    {!isSearchingMessages &&
      messageSearch.trim() &&
      !messageSearchError &&
      messageSearchResults.length === 0 && (
        <p className="message-search-empty">
          No matching messages found.
        </p>
      )}
  </div>
)}

<div className="chat-content-layout">
              <section className="message-section">
                <div
  className="messages-container"
  ref={messagesContainerRef}
  onScroll={() => {
    const container = messagesContainerRef.current;
    if (!container) return;

    const distanceFromBottom =
      container.scrollHeight -
      container.scrollTop -
      container.clientHeight;

    const nearBottom = distanceFromBottom <= 120;

    isNearBottomRef.current = nearBottom;
    setShowScrollToLatest(!nearBottom);
    if (nearBottom) {
  setNewMessagesCount(0);
}
  }}
>

<div className="chat-date-divider">
  <span>{formatMessageDate(
    currentConversation.messages?.[0]?.createdAt
)}
</span>
</div>

{/* PINNED MESSAGES BANNER */}
{currentConversation.messages?.some(
  (msg) => msg.pinned && !msg.deleted
) && (
  <div className="pinned-messages-banner">
    <div className="pinned-banner-heading">
      <span>📌</span>
      <strong>Pinned Messages</strong>
    </div>

    <div className="pinned-messages-list">
      {currentConversation.messages
        .filter((msg) => msg.pinned && !msg.deleted)
        .map((msg) => (
          <button
            key={msg.id}
            type="button"
            className="pinned-message-item"
            onClick={() => {
              messageRefs.current[msg.id]?.scrollIntoView({
                behavior: "smooth",
                block: "center",
              });
            }}
          >
            <strong>{msg.senderUsername || "User"}</strong>
            <span>{msg.text || "Attachment"}</span>
          </button>
        ))}
    </div>
  </div>
)}

{/* MESSAGE HISTORY FILTERS */}
<div className="history-filter-bar">
  {[
    { label: "All", value: "all" },
    { label: "Media", value: "media" },
    { label: "Files", value: "files" },
    { label: "Voice", value: "voice" },
    { label: "Links", value: "links" },
  ].map((filter) => (
    <button
      key={filter.value}
      type="button"
      className={`history-filter-button ${
        historyFilter === filter.value ? "active" : ""
      }`}
      onClick={() => setHistoryFilter(filter.value)}
    >
      {filter.label}
    </button>
  ))}
</div>

{/* MESSAGES AND REACTIONS */}
<div className="messages-list">
                    <AnimatePresence initial={false}>
                      {filteredHistoryMessages.map((item, index) => {
                        const groupedReactions = (
                          item.reactions || []
                        ).reduce((groups, reaction) => {
                          const existing = groups.find(
                            (group) =>
                              group.emoji === reaction.emoji
                          );

                          if (existing) {
                            existing.count += 1;
                            existing.userIds.push(
                              Number(reaction.userId)
                            );
                          } else {
                            groups.push({
                              emoji: reaction.emoji,
                              count: 1,
                              userIds: [
                                Number(reaction.userId),
                              ],
                            });
                          }

                          return groups;
                        }, []);

                        // Detect messages containing only emojis.
const trimmedMessage = (item.text || "").trim();

const isEmojiOnlyMessage =
  !item.deleted &&
  !item.attachments?.length &&
  !item.replyToMessageId &&
  !item.forwarded &&
  trimmedMessage.length > 0 &&
  /^(?=.*[\p{Extended_Pictographic}\p{Regional_Indicator}])[\p{Extended_Pictographic}\p{Emoji_Component}\u200D\uFE0F\u20E3\s]+$/u.test(
    trimmedMessage
  );

                        const currentMessageDate = new Date(item.createdAt);

const previousMessageDate =
    index > 0
        ? new Date(filteredHistoryMessages[index - 1].createdAt)
        : null;

const showDateDivider =
    !previousMessageDate ||
    currentMessageDate.toDateString() !==
        previousMessageDate.toDateString();

                        return (
                        <Fragment key={item.id}>
            {showDateDivider && (
                <div className="chat-date-divider">
                    <span>{formatMessageDate(item.createdAt)}</span>
                </div>
              )}

                          <motion.div

                            ref={(node) => {
                              if (node) {
                                messageRefs.current[item.id] = node;
                              } else {
                                delete messageRefs.current[item.id];
                              }
                            }}
className={`message-row ${
  item.sent
    ? "message-sent"
    : "message-received"
} ${chatSettings.compactMode ? "compact-message" : ""} ${
  isEmojiOnlyMessage ? "emoji-only-row" : ""
}`}
                            initial={{
                              opacity: 0,
                              y: 12,
                            }}
                            animate={{
                              opacity: 1,
                              y: 0,
                            }}
                            transition={{
                              duration: 0.2,
                            }}
                          >
                            {!item.sent && (
                              <Avatar
  person={{
    ...currentConversation,
    profileImage:
      conversationAvatarUrls[currentConversation.id] || "",
  }}
  size="small"
/>
                            )}

                            <div className="message-content">


                              {/* MESSAGE BUBBLE / EDITOR */}
                              {editingMessageId === item.id ? (
                                <div className="message-edit-container">
                                  <textarea
                                    value={editingContent}
                                    onChange={(e) =>
                                      setEditingContent(e.target.value)
                                    }
                                    rows={2}
                                    autoFocus
                                  />

                                  {messageActionError && (
                                    <p className="message-action-error">
                                      {messageActionError}
                                    </p>
                                  )}

                                  <div className="message-edit-actions">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleSaveEdit(item.id)
                                      }
                                      disabled={isSavingMessage}
                                    >
                                      {isSavingMessage
                                        ? "Saving..."
                                        : "Save"}
                                    </button>

                                    <button
                                      type="button"
                                      onClick={handleCancelEdit}
                                      disabled={isSavingMessage}
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </div>
                              ) : (

<div
  className={`message-bubble ${
    item.deleted ? "message-deleted" : ""
  } ${
    !item.deleted &&
    !item.attachments?.length &&
    !item.forwarded &&
    !item.replyToMessageId &&
    item.text?.trim() &&
    /^[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F\u200D\u{1F3FB}-\u{1F3FF}\u20E3\s]+$/u.test(
      item.text.trim()
    )
      ? "emoji-only-message"
      : ""
  }`}
>
{item.forwarded && !item.deleted && (
  <div className="forwarded-message-label">
    <span className="forwarded-message-icon">↪</span>
    <span>Forwarded</span>

    {item.forwardedFromUsername && (
      <span className="forwarded-sender">
        · Originally sent by {item.forwardedFromUsername}
      </span>
    )}
  </div>
)}

  {item.replyToMessageId && !item.deleted && (
    <button
      type="button"
      className="message-reply-preview"
      onClick={() => {
        const originalMessage =
          messageRefs.current[item.replyToMessageId];

        originalMessage?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }}
    >
      <span>{item.replyToSenderUsername}</span>
      <p>{item.replyToContent}</p>
    </button>
  )}

  {item.deleted && (
    <span className="deleted-message-icon">⊘</span>
  )}

  {item.attachments?.length > 0 ? (
  <div className="message-attachments">
    {item.attachments.map((attachment) => (
      <MessageAttachmentPreview
  key={attachment.id}
  attachment={attachment}
  conversationImages={conversationImages}
/>
    ))}
  </div>
) : (
  <div
  className={
    !item.deleted && chatSettings.linkPreviews && /https?:\/\/[^\s]+/i.test(item.text || "")
      ? "message-link-content"
      : undefined
  }
>
  <MessageTextWithLinks text={item.text} />

  {!item.deleted && chatSettings.linkPreviews && (
    <MessageLinkPreview text={item.text} />
  )}
</div>
)}

  {item.edited && !item.deleted && (
    <span className="message-edited-label">
      {" "}(edited)
    </span>
  )}
</div>
)}



{/* MESSAGE META AND RECEIPTS */}
<div className={`message-meta ${isEmojiOnlyMessage ? "emoji-only-meta" : ""}`}>

  {/* TIMESTAMP AND DELIVERY STATUS */}
  <div className="message-meta-info">
    {chatSettings.showTimestamps && (
      <span
  data-tooltip={
    item.createdAt
      ? new Date(item.createdAt).toLocaleString()
      : item.time
  }
>
  {item.time}
</span>
    )}

    {item.sent && (
      <span
        className="message-receipt-tooltip"
        title={
          item.receipts?.length
            ? [
                ...item.receipts
                  .filter((receipt) => receipt.readAt)
                  .map((receipt) => `Read by ${receipt.username}`),

                ...item.receipts
                  .filter((receipt) => receipt.deliveredAt && !receipt.readAt)
                  .map((receipt) => `Delivered to ${receipt.username}`),

                ...item.receipts
                  .filter((receipt) => !receipt.deliveredAt)
                  .map((receipt) => `Waiting for ${receipt.username}`),
              ].join("\n")
            : item.deliveryStatus
        }
      >
        {item.deliveryStatus === "sent" && (
          <Check size={14} className="message-read-icon" />
        )}

        {item.deliveryStatus === "delivered" && (
          <CheckCheck size={14} className="message-read-icon" />
        )}

        {item.deliveryStatus === "read" && (
          <CheckCheck
            size={14}
            className="message-read-icon message-read-blue"
          />
        )}
      </span>
    )}
  </div>

  {/* MESSAGE ACTION BUTTONS */}
  <div className="message-actions">

    {!item.deleted && (
      <button
        type="button"
        className="message-reaction-toggle"
        title="Add reaction"
        onClick={() =>
          setActiveReactionMessageId(
            activeReactionMessageId === item.id ? null : item.id
          )
        }
      >
        <Smile size={15} />
      </button>
    )}

    {!item.deleted && (
      <button
        type="button"
        className="message-reply-toggle"
        title="Reply to message"
        onClick={() => handleStartReply(item)}
      >
        <CornerUpLeft size={15} />
      </button>
    )}
    {!item.deleted && item.text?.trim() && (
  <button
    type="button"
    className="message-copy-toggle"
    title={copiedMessageId === item.id ? "Copied!" : "Copy message"}
    aria-label={copiedMessageId === item.id ? "Copied!" : "Copy message"}
    onClick={async () => {
      try {
        await navigator.clipboard.writeText(item.text);

        setCopiedMessageId(item.id);

        setTimeout(() => {
          setCopiedMessageId(null);
        }, 2000);

      } catch (error) {
        console.error("Failed to copy message:", error);
      }
    }}
  >
    {copiedMessageId === item.id ? (
      <>
        <Check size={15} />
        <span>Copied!</span>
      </>
    ) : (
      <Copy size={15} />
    )}
  </button>
)}

    {!item.deleted && (
      <button
        type="button"
        className={`message-star-toggle ${
          starredMessageIds.some(
            (id) => Number(id) === Number(item.id)
          ) ? "starred" : ""
        }`}
        title={
          starredMessageIds.some(
            (id) => Number(id) === Number(item.id)
          ) ? "Unstar message" : "Star message"
        }
        disabled={starActionLoadingId === item.id}
        onClick={() => handleToggleStar(item.id)}
      >
        <Bookmark
          size={15}
          fill={
            starredMessageIds.some(
              (id) => Number(id) === Number(item.id)
            ) ? "currentColor" : "none"
          }
        />
      </button>
    )}

    {!item.deleted && (
      <button
        type="button"
        className={`message-pin-toggle ${item.pinned ? "pinned" : ""}`}
        title={item.pinned ? "Unpin message" : "Pin message"}
        onClick={() => handleTogglePin(item)}
      >
        <span>📌</span>
        <span>{item.pinned ? "Unpin" : "Pin"}</span>
      </button>
    )}

    {!item.deleted && (
      <button
        type="button"
        className="message-forward-toggle"
        title="Forward message"
        onClick={() => handleStartForward(item)}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M14 5l7 7-7 7" />
          <path d="M21 12H8a5 5 0 0 0-5 5" />
        </svg>
        <span>Forward</span>
      </button>
    )}

    {item.sent && !item.deleted && (
      <>
        <button
          type="button"
          className="message-edit-toggle"
          title="Edit message"
          onClick={() => handleStartEdit(item)}
        >
          Edit
        </button>

        <button
          type="button"
          className="message-delete-toggle"
          title="Delete message"
          disabled={deletingMessageId === item.id}
          onClick={() => setMessageToDelete(item.id)}
        >
          {deletingMessageId === item.id ? "Deleting..." : "Delete"}
        </button>
      </>
    )}

  </div>
</div>


{/* EMOJI PICKER */}
{!item.deleted && (
  <AnimatePresence>
    {activeReactionMessageId === item.id && (
      <motion.div
        className="message-reaction-picker"
        initial={{
          opacity: 0,
          scale: 0.85,
          y: 5,
        }}
        animate={{
          opacity: 1,
          scale: 1,
          y: 0,
        }}
        exit={{
          opacity: 0,
          scale: 0.85,
          y: 5,
        }}
        transition={{
          duration: 0.15,
        }}
      >
        {reactionEmojis.map((emoji) => (
          <button
            key={emoji}
            type="button"
            className="reaction-picker-emoji"
            title={`React with ${emoji}`}
            onClick={() => handleReaction(item, emoji)}
          >
            {emoji}
          </button>
        ))}
      </motion.div>
    )}
  </AnimatePresence>
)}

                              {/* REACTION COUNTS */}
                              {groupedReactions.length > 0 && (
                                <div className="message-reactions">
                                  {groupedReactions.map((reaction) => {
                                    const isSelected =
                                      reaction.userIds.includes(
                                        Number(currentUser.id)
                                      );

                                    return (
                                      <button
                                        key={reaction.emoji}
                                        type="button"
                                        className={`message-reaction-chip ${
                                          isSelected
                                            ? "reaction-selected"
                                            : ""
                                        }`}
                                        title={
                                          isSelected
                                            ? "Click to remove your reaction"
                                            : "Click to react"
                                        }
                                        onClick={() =>
                                          handleReaction(
                                            item,
                                            reaction.emoji
                                          )
                                        }
                                      >
                                        <span>{reaction.emoji}</span>
                                        <span>{reaction.count}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          </motion.div>
                          </Fragment>
                        );
                      })}
                    </AnimatePresence>
                  </div>
                </div>
                {newMessagesCount > 0 && showScrollToLatest && (
  <button
    type="button"
    className="new-messages-button"
    onClick={() => {
      const container = messagesContainerRef.current;

      if (container) {
        container.scrollTo({
          top: container.scrollHeight,
          behavior: "smooth",
        });

        isNearBottomRef.current = true;
        setNewMessagesCount(0);
        setShowScrollToLatest(false);
      }
    }}
  >
    ↓ {newMessagesCount} new messages
  </button>
)}
                {showScrollToLatest && (
  <button
    type="button"
    className="scroll-to-latest-button"
    title="Scroll to latest message"
    aria-label="Scroll to latest message"
    onClick={() => {
      const container = messagesContainerRef.current;

      if (container) {
        container.scrollTo({
          top: container.scrollHeight,
          behavior: "smooth",
        });

        isNearBottomRef.current = true;
        setShowScrollToLatest(false);
      }
    }}
  >
    ↓
    <span>Latest</span>
  </button>
)}

                {attachmentError && (
  <p className="message-action-error">
    {attachmentError}
  </p>
)}

{isUploadingFile && (
  <p className="composer-hint">
    Uploading attachment...
  </p>
)}
                {/* MESSAGE COMPOSER */}
                <div className="message-composer-wrapper">

                  {isRecording && (
  <div className="voice-recording-bar">
    <span className="recording-indicator"></span>

    <span>Recording voice message...</span>

    <strong>
      {Math.floor(recordingDuration / 60)}:
      {String(recordingDuration % 60).padStart(2, "0")}
    </strong>

    <button
      type="button"
      onClick={stopVoiceRecording}
      className="voice-stop-button"
    >
      Stop
    </button>
  </div>
)}

{recordedAudio && !isRecording && (
  <div className="voice-preview-bar">
    <audio
      controls
      src={recordedAudioUrl}
      className="message-audio-player"
    />

    <button
      type="button"
      onClick={() => {
        setRecordedAudio(null);
        setRecordingDuration(0);
      }}
    >
      Discard
    </button>

    <button
      type="button"
      onClick={sendRecordedAudio}
      disabled={isUploadingFile}
    >
      {isUploadingFile ? "Sending..." : "Send voice message"}
    </button>
  </div>
)}
                  <input
  ref={fileInputRef}
  type="file"
  hidden
  accept="image/*,video/mp4,video/webm,video/quicktime,.pdf,.txt,.doc,.docx,.xls,.xlsx"
  onChange={(e) => {
    const file = e.target.files?.[0];
    if (file) handleUploadFile(file);
    e.target.value = "";
  }}
/>

<input
  ref={imageInputRef}
  type="file"
  hidden
  accept="image/*"
  onChange={(e) => {
    const file = e.target.files?.[0];
    if (file) handleUploadFile(file);
    e.target.value = "";
  }}
/>
                  {replyingTo && (
                    <div className="reply-composer-preview">
                      <div className="reply-composer-content">
                        <span>
                          Replying to {replyingTo.senderUsername}
                        </span>
                        <p>{replyingTo.text}</p>
                      </div>

                      <button
                        type="button"
                        className="reply-composer-close"
                        title="Cancel reply"
                        onClick={() => setReplyingTo(null)}
                      >
                        <X size={18} />
                      </button>
                    </div>
                  )}

                  {showEmojiPicker && (
  <div className="emoji-picker-container">
    <button
      type="button"
      className="emoji-picker-close"
      title="Close emoji picker"
      onClick={() => setShowEmojiPicker(false)}
    >
      <X size={18} />
    </button>

    <EmojiPicker
      onEmojiClick={handleEmojiClick}
      theme="auto"
      width="100%"
      height={380}
      searchPlaceholder="Search emojis..."
      previewConfig={{ showPreview: false }}
    />
  </div>
)}

                  <form
                    className="message-composer"
                    onSubmit={sendMessage}
                  >
                    <button
                      type="button"
                      className="composer-icon"
                      title="Attach file"
                      onClick={() => fileInputRef.current?.click()}
disabled={isUploadingFile}
                    >
                      <Paperclip size={19} />
                    </button>

                    <button
  type="button"
  className={`composer-icon ${isRecording ? "recording-active" : ""}`}
  title={isRecording ? "Stop recording" : "Record voice message"}
  onClick={isRecording ? stopVoiceRecording : startVoiceRecording}
  disabled={isUploadingFile}
>
  <Mic size={19} />
</button>

 <input
  ref={messageInputRef}
  type="text"
  placeholder={`Message ${currentConversation.name}...`}
  value={message}
  onChange={handleMessageChange}
/>

                    <button
  type="button"
  className="composer-icon optional-composer-icon"
  title="Add image"
  onClick={() => imageInputRef.current?.click()}
  disabled={isUploadingFile}
>
  <Image size={19} />
</button>

                    <button
  type="button"
  className={`composer-icon optional-composer-icon ${
    showEmojiPicker ? "emoji-button-active" : ""
  }`}
  title="Emoji"
  onClick={() => setShowEmojiPicker((prev) => !prev)}
>
  <Smile size={19} />
</button>

                    <button
                      type="submit"
                      className="send-message-button"
                      disabled={!message.trim()}
                      title="Send message"
                    >
                      <Send size={18} />
                    </button>
                  </form>

                  <p className="composer-hint">
                    {loadError ||
                      (socketConnected
                        ? "Connected · Press Enter to send"
                        : "Connecting to Syncore real-time messaging...")}
                  </p>
                </div>
              </section>


{/* CONVERSATION INFORMATION PANEL */}
<AnimatePresence>
  {showInfo && (
    <motion.aside
      className="conversation-info-panel"
      initial={{ opacity: 0, width: 0 }}
      animate={{ opacity: 1, width: 250 }}
      exit={{ opacity: 0, width: 0 }}
    >
      <div className="info-panel-header">
        <h3>Details</h3>

        <button
          className="icon-button"
          onClick={() => setShowInfo(false)}
        >
          <X size={18} />
        </button>
      </div>

      <div className="info-profile">
        <Avatar
  person={{
    ...currentConversation,
    profileImage:
      conversationAvatarUrls[currentConversation.id] || "",
  }}
  size="large"
/>
        <h3>{currentConversation.name}</h3>
        <p>{currentPresenceText}</p>
      </div>

      <div className="info-divider" />

      <div className="info-detail">
        <span>Conversation</span>
        <strong>
          {currentConversation.type === "GROUP"
            ? "Group conversation"
            : "Direct message"}
        </strong>
      </div>

      {currentConversation.type === "GROUP" ? (
        <>
        <input
  ref={groupPhotoInputRef}
  type="file"
  accept="image/jpeg,image/png,image/webp"
  hidden
  onChange={handleGroupPhotoChange}
/>
          <div className="info-detail">
            <span>Description</span>
            <strong>
              {currentConversation.description || "No description added"}
            </strong>
          </div>

          {currentConversation.createdById === currentUser?.id && (
            <div className="group-management-actions">
              <button
                className="group-management-button group-edit-button"
                onClick={() => {
                  setGroupNameInput(currentConversation.name || "");
                  setGroupDescriptionInput(
                    currentConversation.description || ""
                  );
                  setGroupActionError("");
                  setGroupActionSuccess("");
                  setShowEditGroup(true);
                }}
              >
                Edit Group Details
              </button>
              <button
  type="button"
  className="group-management-button group-photo-change-button"
  onClick={() => groupPhotoInputRef.current?.click()}
  disabled={isUpdatingGroupPhoto}
>
  {isUpdatingGroupPhoto ? "Updating..." : "Change Group Photo"}
</button>

{currentConversation.groupImage && (
  <button
    type="button"
    className="group-management-button group-photo-remove-button"
    onClick={() => setShowRemovePhotoConfirm(true)}
    disabled={isUpdatingGroupPhoto}
  >
    Remove Group Photo
  </button>
)}
            </div>
          )}

          <div className="info-divider" />

          <div className="group-members-section">
            <div className="group-members-heading">
              <strong>Members</strong>
              <span>{groupMembers.length}</span>
            </div>

            {groupActionError && (
              <p className="group-action-error">{groupActionError}</p>
            )}

            {groupActionSuccess && (
              <p className="group-action-success">
                {groupActionSuccess}
              </p>
            )}

            {isLoadingGroupMembers ? (
              <p className="group-empty-message">Loading members...</p>
            ) : (
              groupMembers.map((member) => {
                const isCurrentUser =
                  Number(member.userId) === Number(currentUser?.id);

                const isCreator =
                  Number(member.userId) ===
                  Number(currentConversation.createdById);

                const currentUserMembership = groupMembers.find(
                  (item) =>
                    Number(item.userId) === Number(currentUser?.id)
                );

                const isAdmin =
                  currentUserMembership?.role === "ADMIN";

                const canRemove =
                  isAdmin &&
                  !isCreator &&
                  (!(
                    member.role === "ADMIN"
                  ) || Number(currentUser?.id) ===
                    Number(currentConversation.createdById));

                return (
                  <div className="group-member-item" key={member.userId}>
                    <div className="group-member-avatar">
                      {(member.username || "U").charAt(0).toUpperCase()}
                    </div>

                    <div className="group-member-info">
                      <strong>
                        {member.username || "User"}
                        {isCurrentUser && " (You)"}
                      </strong>

                      <span>
                        {member.role === "ADMIN" ? "Admin" : "Member"}
                        {isCreator ? " · Creator" : ""}
                      </span>
                    </div>

                    <div className="group-member-actions">
                      {currentConversation.createdById ===
                        currentUser?.id &&
                        member.role !== "ADMIN" && (
                          <button
                            title="Promote to admin"
                            onClick={() =>
                              handlePromoteGroupMember(member.userId)
                            }
                          >
                            Promote
                          </button>
                        )}

                      {canRemove && (
  <button
    className="group-remove-button"
    title="Remove member"
    onClick={() => setMemberToRemove(member.userId)}
  >
    Remove
  </button>
)}
                    </div>
                  </div>
                );
              })
            )}

            {groupMembers.some(
              (member) =>
                Number(member.userId) === Number(currentUser?.id) &&
                member.role === "ADMIN"
            ) && (
              <button
                className="group-management-button"
                onClick={() => {
                  setSelectedUserIds([]);
                  setGroupActionError("");
                  setGroupActionSuccess("");
                  setShowAddMembers(true);
                  loadAvailableUsers();
                }}
              >
                + Add Members
              </button>
            )}
          </div>

          {showEditGroup && (
            <div className="group-edit-form">
              <h4>Edit Group</h4>

              <form onSubmit={handleUpdateGroupDetails}>
                <input
                  type="text"
                  placeholder="Group name"
                  value={groupNameInput}
                  onChange={(e) =>
                    setGroupNameInput(e.target.value)
                  }
                  maxLength={100}
                  required
                />

                <textarea
                  placeholder="Group description"
                  value={groupDescriptionInput}
                  onChange={(e) =>
                    setGroupDescriptionInput(e.target.value)
                  }
                  maxLength={500}
                  rows={3}
                />

                <button type="submit" disabled={isUpdatingGroup}>
                  {isUpdatingGroup ? "Saving..." : "Save Changes"}
                </button>

                <button
                  type="button"
                  onClick={() => setShowEditGroup(false)}
                >
                  Cancel
                </button>
              </form>
            </div>
          )}

          {showAddMembers && (
            <div className="group-edit-form">
              <h4>Add Members</h4>

              {isLoadingUsers ? (
                <p>Loading users...</p>
              ) : availableUsers.length === 0 ? (
                <p>No available users to add.</p>
              ) : (
                <div className="available-users-list">
                  {availableUsers.map((user) => (
                    <label
                      className="available-user-item"
                      key={user.id}
                    >
                      <input
                        type="checkbox"
                        checked={selectedUserIds.includes(user.id)}
                        onChange={() =>
                          handleSelectGroupUser(user.id)
                        }
                      />

                      <span>{user.username || user.email}</span>
                    </label>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={handleSubmitAddGroupMembers}
                disabled={
                  selectedUserIds.length === 0 || isLoadingUsers
                }
              >
                Add Selected
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowAddMembers(false);
                  setSelectedUserIds([]);
                }}
              >
                Cancel
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="info-detail">
          <span>Status</span>
          <strong>
            {currentConversation.online
              ? "Online"
              : currentPresenceText}
          </strong>
        </div>
      )}
    </motion.aside>
  )}
</AnimatePresence>

            </div>
          </>
        ) : (
          <div className="welcome-screen">
  <div className="welcome-content">
    <div className="welcome-logo">
      <MessageCircle size={42} />
    </div>

    <span className="welcome-eyebrow">
      YOUR SPACE. YOUR CONVERSATIONS.
    </span>

    <h1>Welcome to Syncore</h1>

    <p className="welcome-description">
      Stay connected with your people. Start conversations,
      share files, and collaborate with your teams — all in one place.
    </p>

    <div className="welcome-features">
      <div className="welcome-feature">
        <div className="welcome-feature-icon">
          <MessageCircle size={22} />
        </div>
        <strong>Real-time messaging</strong>
        <span>Chat and stay connected instantly.</span>
      </div>

      <div className="welcome-feature">
        <div className="welcome-feature-icon">
          <Users size={22} />
        </div>
        <strong>Group conversations</strong>
        <span>Bring your teams together.</span>
      </div>

      <div className="welcome-feature">
        <div className="welcome-feature-icon">
          <ShieldCheck size={22} />
        </div>
        <strong>Privacy matters</strong>
        <span>Your conversations are protected by account security.</span>
      </div>
        </div>

    {/* ONLINE MEMBERS */}
    <div className="welcome-online-members">
      <div className="welcome-online-header">
        <div>
          <h3>Members Online</h3>
          <span>
            {contacts.filter((contact) => contact.online).length} people available
          </span>
        </div>

        <span className="online-status-indicator">
          <span className="online-status-dot"></span>
          Live
        </span>
      </div>

      <div className="welcome-online-list">
        {contacts
          .filter((contact) => contact.online)
          .slice(0, 8)
          .map((member) => (
            <button
  type="button"
  className="welcome-online-member"
  key={member.id}
  onClick={() => handleStartChat(member)}
>
              <div className="welcome-online-avatar">
                {onlineMemberImages[member.id] ? (
                  <img
                    src={onlineMemberImages[member.id]}
                    alt={member.username}
                  />
                ) : (
                  <span>
                    {(member.username || member.email || "?")
                      .charAt(0)
                      .toUpperCase()}
                  </span>
                )}

                <span className="welcome-online-dot"></span>
              </div>

              <span className="welcome-online-name">
                {member.username || member.email}
              </span>
            </button>
          ))}

        {contacts.filter((contact) => contact.online).length === 0 && (
          <p className="welcome-no-online">
            No other members are online right now.
          </p>
        )}
      </div>
    </div>

    <div className="welcome-actions">
  <button
    type="button"
    className="welcome-action primary"
    onClick={() => {
  setShowCreateGroupModal(false);
  setSelectedContact(null);
  setContactSearch("");
  setActiveNav("contacts");
}}
  >
    <MessageCircle size={19} />
    <span>Start New Chat</span>
  </button>

  <button
    type="button"
    className="welcome-action secondary"
    onClick={() => {
      setNewGroupName("");
      setNewGroupDescription("");
      setSelectedCreateGroupUsers([]);
      setCreateGroupError("");
      setShowCreateGroupModal(true);
      loadCreateGroupUsers();
    }}
  >
    <Users size={19} />
    <span>Create Group</span>
  </button>
</div>
  </div>

  <div className="welcome-footer">
    <ShieldCheck size={15} />
    <span>Syncore· Stay connected, effortlessly.</span>
  </div>
</div>
        )}
      </main>
      <ManageMembersModal
  open={showManageMembersModal}
  groupName={currentConversation?.name}
  members={groupMembers}
  currentUser={currentUser}
  createdById={currentConversation?.createdById}
  loading={isLoadingGroupMembers}
  error={groupActionError}
  onClose={() => setShowManageMembersModal(false)}
/>

{/* CREATE GROUP MODAL */}
{showCreateGroupModal && (
  <div className="forward-modal-overlay">
    <div className="forward-modal">
      <div className="forward-modal-header">
        <h3>Create New Group</h3>

        <button
          type="button"
          onClick={() => setShowCreateGroupModal(false)}
        >
          <X size={20} />
        </button>
      </div>

      <div className="group-edit-form">
        <label>Group Name</label>
        <input
          type="text"
          placeholder="Enter group name"
          value={newGroupName}
          onChange={(e) => setNewGroupName(e.target.value)}
        />

        <label>Description</label>
        <textarea
          placeholder="Enter group description (optional)"
          value={newGroupDescription}
          onChange={(e) => setNewGroupDescription(e.target.value)}
        />

        <h4>Select Members</h4>

        {isLoadingCreateGroupUsers ? (
          <p>Loading users...</p>
        ) : createGroupUsers.length === 0 ? (
          <p>No users available.</p>
        ) : (
          <div className="available-users-list">
            {createGroupUsers.map((user) => (
              <label
                key={user.id}
                className="available-user-item"
              >
                <input
                  type="checkbox"
                  checked={selectedCreateGroupUsers.includes(user.id)}
                  onChange={() =>
                    handleSelectCreateGroupUser(user.id)
                  }
                />

                <span>{user.username || user.email}</span>
              </label>
            ))}
          </div>
        )}

        <p>
          Selected members: {selectedCreateGroupUsers.length}
        </p>

        {createGroupError && (
          <p className="forward-error">{createGroupError}</p>
        )}

        <div className="forward-modal-actions">
          <button
            type="button"
            onClick={() => setShowCreateGroupModal(false)}
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleCreateGroup}
            disabled={isCreatingGroup || isLoadingCreateGroupUsers}
          >
            {isCreatingGroup ? "Creating..." : "Create Group"}
          </button>
        </div>
      </div>
    </div>
  </div>
)}

<InviteMembersModal
  open={showInviteMembersModal}
  users={availableUsers}
  selectedUserIds={selectedUserIds}
  loading={isLoadingUsers}
  submitting={isSubmittingInvites}
  error={groupActionError}
  success={groupActionSuccess}
  onToggleUser={handleSelectGroupUser}
  onSubmit={handleSubmitInviteMembers}
  onClose={() => {
    setShowInviteMembersModal(false);
    setSelectedUserIds([]);
    setGroupActionError("");
    setGroupActionSuccess("");
  }}
/>
<EditWorkspaceModal
  open={showEditGroup}
  groupName={groupNameInput}
  groupDescription={groupDescriptionInput}
  photoUrl={conversationAvatarUrls[currentConversation?.id] || ""}
  hasGroupPhoto={Boolean(currentConversation?.groupImage)}
  loading={isUpdatingGroup}
  photoLoading={isUpdatingGroupPhoto}
  error={groupActionError}
  photoInputRef={groupPhotoInputRef}
  onChangePhoto={() => groupPhotoInputRef.current?.click()}
  onPhotoChange={handleGroupPhotoChange}
  onRemovePhoto={() => setShowRemovePhotoConfirm(true)}
  onClose={() => {
    setShowEditGroup(false);
    setGroupActionError("");
  }}
  onSave={handleUpdateGroupDetails}
/>
<ConfirmDialog
  open={showRemovePhotoConfirm}
  title="Remove group photo?"
  message="Are you sure you want to remove this group's photo? This action cannot be undone."
  confirmText="Remove photo"
  cancelText="Keep photo"
  loading={isUpdatingGroupPhoto}
  onConfirm={async () => {
  const removed = await handleRemoveGroupPhoto();

  if (removed) {
    setShowRemovePhotoConfirm(false);
  }
}}
  onCancel={() => {
    if (!isUpdatingGroupPhoto) {
      setShowRemovePhotoConfirm(false);
    }
  }}
/>

{/* CLEAR CONVERSATION CONFIRMATION */}
<ConfirmDialog
  open={showClearConversationConfirm}
  title="Clear conversation?"
  message="This will clear your conversation history from your account only. Other participants will still see their messages. This action cannot be undone."
  confirmText={
    isClearingConversation
      ? "Clearing..."
      : "Clear conversation"
  }
  cancelText="Cancel"
  onConfirm={handleClearConversation}
  onCancel={() => {
    if (!isClearingConversation) {
      setShowClearConversationConfirm(false);
    }
  }}
/>

{/* DELETE MESSAGE CONFIRMATION */}
<ConfirmDialog
  open={Boolean(messageToDelete)}
  title="Delete message?"
  message="Are you sure you want to delete this message? This action cannot be undone."
  confirmText="Delete message"
  cancelText="Cancel"
  onConfirm={() => {
    handleDeleteMessage(messageToDelete);
    setMessageToDelete(null);
  }}
  onCancel={() => setMessageToDelete(null)}
/>

<ConfirmDialog
  open={Boolean(memberToRemove)}
  title="Remove group member?"
  message="Are you sure you want to remove this member from the group?"
  confirmText="Remove member"
  cancelText="Cancel"
  onConfirm={async () => {
    const removed = await handleRemoveGroupMember(memberToRemove);

    if (removed) {
      setMemberToRemove(null);
    }
  }}
  onCancel={() => setMemberToRemove(null)}
/>

{/* LEAVE WORKSPACE CONFIRMATION */}
<ConfirmDialog
  open={showLeaveWorkspaceConfirm}
  title="Leave workspace?"
  message={
    leaveWorkspaceError ||
    `Are you sure you want to leave "${currentConversation?.name || "this group"}"?`
  }
  confirmText="Leave workspace"
  cancelText="Stay"
  onConfirm={handleLeaveWorkspace}
  onCancel={() => {
    setShowLeaveWorkspaceConfirm(false);
    setLeaveWorkspaceError("");
  }}
/>
      {/* FORWARD MESSAGE MODAL */}
{showForwardModal && (
  <div className="forward-modal-overlay">
    <div className="forward-modal">
      <div className="forward-modal-header">
        <h3>Forward Message</h3>

        <button
          type="button"
          onClick={() => {
            setShowForwardModal(false);
            setMessageToForward(null);
            setForwardError("");
          }}
        >
          <X size={20} />
        </button>
      </div>

      <div className="forward-message-preview">
        <span>Forwarding message</span>
        <p>
          {messageToForward?.text ||
            messageToForward?.content ||
            "Attachment"}
        </p>
      </div>

      <label htmlFor="forwardConversation">
        Select conversation
      </label>

      <select
        id="forwardConversation"
        value={selectedForwardConversationId}
        onChange={(e) =>
          setSelectedForwardConversationId(e.target.value)
        }
      >
        <option value="">Choose a conversation</option>

        {conversations
          .filter(
          (conversation) =>
          Number(conversation.id) !== Number(selectedId)
          )
          .map((conversation) => (
            <option
              key={conversation.id}
              value={conversation.id}
            >
              {conversation.name}
            </option>
          ))}
      </select>

      {forwardError && (
        <p className="forward-error">{forwardError}</p>
      )}

      <div className="forward-modal-actions">
        <button
          type="button"
          onClick={() => {
            setShowForwardModal(false);
            setMessageToForward(null);
            setForwardError("");
          }}
        >
          Cancel
        </button>

        <button
          type="button"
          onClick={handleSubmitForward}
          disabled={
            !selectedForwardConversationId || isForwarding
          }
        >
          {isForwarding ? "Forwarding..." : "Forward"}
        </button>
      </div>
    </div>
  </div>
)}


    {/* MY PROFILE MODAL */}
<AnimatePresence>
  {showProfile && (
    <motion.div
      className="profile-modal-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={() => setShowProfile(false)}
    >
      <motion.div
        className="profile-modal"
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="profile-modal-header">
          <h2>My Profile</h2>

          <button
  type="button"
  onClick={() => {
    if (profileImagePreview) {
      URL.revokeObjectURL(profileImagePreview);
    }

    setSelectedProfileFile(null);
    setProfileImagePreview("");
    setProfileError("");
    setIsEditingProfile(false);
    setShowProfile(false);
  }}
  title="Close"
>
  <X size={20} />
</button>
        </div>

        <div className="profile-modal-content">
          <div className="profile-modal-avatar">
            {profileImageUrl ? (
  <img
    src={profileImageUrl}
    alt="Profile"
  />
) : (
  getInitials(currentUser?.username || "User")
)}
          </div>

          <h3>{currentUser?.username || "User"}</h3>

          <p>{currentUser?.email || "Email unavailable"}</p>


{!isEditingProfile ? (
  <>
    <div className="profile-details">
      <div className="profile-detail-item">
        <span>Account status</span>
        <strong>
          {currentUser?.online ? "Online" : "Offline"}
        </strong>
      </div>

      <div className="profile-detail-item">
        <span>Last seen</span>
        <strong>{formatLastSeen(currentUser?.lastSeen)}</strong>
      </div>

      <div className="profile-detail-item">
        <span>Member since</span>
        <strong>
          {currentUser?.createdAt
            ? new Date(currentUser.createdAt).toLocaleDateString()
            : "Unavailable"}
        </strong>
      </div>
    </div>

    <button
      type="button"
      className="profile-edit-button"
      onClick={() => {
        setEditUsername(currentUser?.username || "");
        setEditProfileImage(currentUser?.profileImage || "");
        setProfileError("");
        setIsEditingProfile(true);
      }}
    >
      Edit Profile
    </button>
  </>
) : (
  <form
    className="profile-edit-form"
    onSubmit={handleSaveProfile}
  >
    <label>Username</label>
    <input
      type="text"
      value={editUsername}
      onChange={(e) => setEditUsername(e.target.value)}
      maxLength={50}
      required
    />

    <div className="profile-form-group">
  <label>Profile Picture</label>

  <div className="profile-image-upload">
    <img
      src={
        profileImagePreview ||
        profileImageUrl ||
        `https://ui-avatars.com/api/?name=${encodeURIComponent(
          currentUser?.username || "User"
        )}`
      }
      alt="Profile preview"
      className="profile-upload-preview"
    />

    <label className="profile-upload-button">
      Choose Image
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={handleProfileImageSelect}
      />
    </label>
    {(currentUser?.profileImage || profileImagePreview || selectedProfileFile) && (
  <button
    type="button"
    className="profile-remove-button"
    onClick={handleRemoveProfileImage}
    disabled={isRemovingProfileImage || isSavingProfile}
  >
    {isRemovingProfileImage ? "Removing..." : "Remove Picture"}
  </button>
)}
  </div>

  <small>JPG, PNG, or WebP. Maximum size: 5 MB.</small>
</div>

    {profileError && (
      <p className="profile-error">{profileError}</p>
    )}

    <div className="profile-edit-actions">
      <button
  type="button"
  onClick={() => {
    if (profileImagePreview) {
      URL.revokeObjectURL(profileImagePreview);
    }

    setSelectedProfileFile(null);
    setProfileImagePreview("");
    setProfileError("");
    setIsEditingProfile(false);
  }}
>
  Cancel
</button>

      <button type="submit" disabled={isSavingProfile}>
        {isSavingProfile ? "Saving..." : "Save Changes"}
      </button>
    </div>
  </form>
)}

        </div>
      </motion.div>
    </motion.div>
  )}
</AnimatePresence>
</motion.div>
  );
}

export default Chat;
