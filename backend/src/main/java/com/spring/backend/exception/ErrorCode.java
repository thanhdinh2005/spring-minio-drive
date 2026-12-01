package com.spring.backend.exception;

import lombok.Getter;
import org.springframework.http.HttpStatus;

@Getter
public enum ErrorCode {

  // ===== User =====
  USER_NOT_FOUND(HttpStatus.NOT_FOUND, "ERR_USER_001", "User not found"),
  USER_ALREADY_EXISTS(HttpStatus.CONFLICT, "ERR_USER_002", "Email already exists"),
  USER_LOCKED(HttpStatus.FORBIDDEN, "ERR_USER_003", "Account is locked"),
  INVALID_CREDENTIALS(HttpStatus.UNAUTHORIZED, "ERR_USER_004", "Invalid email or password"),
  INVALID_FIREBASE_TOKEN(HttpStatus.UNAUTHORIZED, "ERR_USER_005", "Invalid Firebase credential"),
  FIREBASE_EMAIL_NOT_VERIFIED(HttpStatus.UNAUTHORIZED, "ERR_USER_006", "Firebase email is not verified"),
  FIREBASE_LOGIN_NOT_CONFIGURED(HttpStatus.INTERNAL_SERVER_ERROR, "ERR_USER_007", "Firebase login is not configured"),
  EMAIL_NOT_VERIFIED(HttpStatus.FORBIDDEN, "ERR_USER_008", "Email is not verified. Please check your inbox and verify your account"),
  INVALID_VERIFY_TOKEN(HttpStatus.BAD_REQUEST, "ERR_USER_009", "Invalid or expired verification token"),

  // ===== Folder =====
  FOLDER_NOT_FOUND(HttpStatus.NOT_FOUND, "ERR_FOLDER_001", "Folder not found"),
  FOLDER_ACCESS_DENIED(HttpStatus.FORBIDDEN, "ERR_FOLDER_002", "You don't have access to this folder"),
  INVALID_FOLDER_NAME(HttpStatus.BAD_REQUEST, "ERR_FOLDER_003", "Folder name contains invalid characters"),

  // ===== Document =====
  DOCUMENT_NOT_FOUND(HttpStatus.NOT_FOUND, "ERR_DOC_001", "Document not found"),
  DOCUMENT_TOO_LARGE(HttpStatus.PAYLOAD_TOO_LARGE, "ERR_DOC_002", "File exceeds storage limit"),
  DOCUMENT_ACCESS_DENIED(HttpStatus.FORBIDDEN, "ERR_DOC_003", "You don't have access to this document"),

  // ===== Permission =====
  PERMISSION_NOT_FOUND(HttpStatus.NOT_FOUND, "ERR_PERM_001", "Permission not found"),
  INVALID_SHARE_TARGET(
          HttpStatus.BAD_REQUEST,
          "ERR_PERM_002",
          "A recipient is required and must not be the folder owner"
  ),
  CANNOT_SHARE_WITHOUT_OWNERSHIP(HttpStatus.FORBIDDEN, "ERR_PERM_003", "Only the owner can share this folder"),
  INVALID_SHARE_PERMISSION(HttpStatus.BAD_REQUEST, "ERR_PERM_004",  "Share permission must be VIEW or EDIT"),
  CANNOT_SHARE_WITH_OWNER(HttpStatus.BAD_REQUEST, "ERR_PERM_005", "Cannot share a folder with its owner"),


  // ===== Payment =====
  PAYMENT_NOT_FOUND(
    HttpStatus.NOT_FOUND,
    "ERR_PAY_001",
    "Payment transaction not found"
  ),
  PAYMENT_INVALID_SIGNATURE(
    HttpStatus.BAD_REQUEST,
    "ERR_PAY_002",
    "Invalid payment signature"
  ),
  PAYMENT_INVALID_AMOUNT(
    HttpStatus.BAD_REQUEST,
    "ERR_PAY_003",
    "Payment amount is invalid"
  ),
  PAYMENT_INVALID_TRANSACTION(
    HttpStatus.CONFLICT,
    "ERR_PAY_004",
    "Payment transaction is invalid"
  ),


  // ===== Request / fallback =====
  VALIDATION_ERROR(HttpStatus.BAD_REQUEST, "ERR_REQ_001", "Invalid request"),
  MALFORMED_REQUEST(HttpStatus.BAD_REQUEST, "ERR_REQ_002", "Malformed request body"),
  METHOD_NOT_ALLOWED(HttpStatus.METHOD_NOT_ALLOWED, "ERR_REQ_003", "HTTP method not supported"),
  NOT_FOUND(HttpStatus.NOT_FOUND, "ERR_REQ_004", "Resource not found"),
  UNAUTHORIZED(HttpStatus.UNAUTHORIZED, "ERR_REQ_005", "Incorrect email or password"),
  SHARE_PERMISSION_CONFLICT(
          HttpStatus.CONFLICT,
          "ERR_PERM_006",
          "A permission already exists for this folder and user"
  ),
  PUBLIC_LINK_NOT_FOUND(
        HttpStatus.NOT_FOUND,
        "ERR_PERM_007",
        "Public link not found or revoked"
),
  // ===== System =====
  INTERNAL_SERVER_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "ERR_SYS_001", "An unexpected error occurred. Please try again later."),
  STORAGE_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "ERR_SYS_002", "Storage operation failed");

  private final HttpStatus httpStatus;
  private final String code;
  private final String message;

  ErrorCode(HttpStatus httpStatus, String code, String message) {
    this.httpStatus = httpStatus;
    this.code = code;
    this.message = message;
  }
}
