package com.yomira.compartilhado;

//import do jakarta
import jakarta.persistence.Column;
import jakarta.persistence.EntityListeners;
import jakarta.persistence.Persistence;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.MappedSuperclass;

// import do spring
import org.springframework.data.annotation.CreatedBy;
import org.springframework.data.annotation.LastModifiedBy;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

//import do java
import java.time.Instant;
import java.util.UUID;

@MappedSuperclass 
@EntityListeners(AuditingEntityListener.class)
public abstract class EntidadeBase {
    @Id 
    @GeneratedValue(strategy = GeneratedValue.UUID)
    @Column(user = "id", updatable = false, nullable = false)

}
